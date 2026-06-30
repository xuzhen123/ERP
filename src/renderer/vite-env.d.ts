/// <reference types="vite/client" />

interface Window {
  attendanceAPI?: {
    saveExcel: (payload: {
      defaultFileName: string;
      buffer: ArrayBuffer;
    }) => Promise<{ canceled: true } | { canceled: false; filePath: string }>;
    saveJson: (payload: {
      defaultFileName: string;
      content: string;
    }) => Promise<{ canceled: true } | { canceled: false; filePath: string }>;
    openJson: () => Promise<{ canceled: true } | { canceled: false; filePath: string; content: string }>;
    openBinaryFile: (payload: {
      title: string;
      extensions: string[];
    }) => Promise<{ canceled: true } | { canceled: false; filePath: string; buffer: ArrayBuffer }>;
    sqliteStatus: () => Promise<
      | { available: false; path: string; hasData: false; entityCount: 0 }
      | { available: true; path: string; hasData: boolean; entityCount: number; updatedAt?: string; exists: boolean }
    >;
    saveSQLiteBackup: (payload: unknown) => Promise<
      | { available: false; path: string; hasData: false; entityCount: 0 }
      | { available: true; path: string; hasData: boolean; entityCount: number; updatedAt?: string; exists: boolean }
    >;
    loadSQLiteBackup: () => Promise<unknown | null>;
    appInfo: () => Promise<{ name: string; version: string; platform: string; arch: string; userDataPath: string }>;
  };
}
