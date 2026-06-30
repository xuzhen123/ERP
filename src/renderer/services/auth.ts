import type { User } from '../types';

export const hashPassword = async (password: string): Promise<string> => {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return `sha256:${Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
};

export const isPasswordHashed = (password: string): boolean => password.startsWith('sha256:');

export const validateLogin = async (users: User[], username: string, password: string): Promise<User | null> => {
  const normalizedUsername = username.trim();
  const user = users.find((item) => item.username === normalizedUsername);
  if (!user) return null;
  if (user.enabled === false) return null;

  if (!isPasswordHashed(user.password)) {
    return user.password === password ? user : null;
  }

  return user.password === (await hashPassword(password)) ? user : null;
};
