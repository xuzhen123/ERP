export interface EncryptedBackupPayload {
  version: 1;
  encrypted: true;
  algorithm: 'AES-GCM';
  salt: string;
  iv: string;
  payload: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));

const fromBase64 = (value: string): Uint8Array =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer;

const deriveKey = async (password: string, salt: Uint8Array): Promise<CryptoKey> => {
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: 120000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

export const isEncryptedBackupPayload = (payload: unknown): payload is EncryptedBackupPayload =>
  Boolean(payload && typeof payload === 'object' && (payload as Partial<EncryptedBackupPayload>).encrypted === true);

export const encryptBackupPayload = async (payload: unknown, password: string): Promise<EncryptedBackupPayload> => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, encoder.encode(JSON.stringify(payload)));
  return {
    version: 1,
    encrypted: true,
    algorithm: 'AES-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    payload: toBase64(new Uint8Array(encrypted))
  };
};

export const decryptBackupPayload = async (payload: EncryptedBackupPayload, password: string): Promise<unknown> => {
  const key = await deriveKey(password, fromBase64(payload.salt));
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toArrayBuffer(fromBase64(payload.iv)) }, key, toArrayBuffer(fromBase64(payload.payload)));
  return JSON.parse(decoder.decode(decrypted)) as unknown;
};
