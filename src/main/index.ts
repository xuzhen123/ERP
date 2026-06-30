import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { join } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { SQLiteStore } from './sqliteStore';

let sqliteStore: SQLiteStore;

const createWindow = (): void => {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1080,
    minHeight: 720,
    title: '考勤ERP',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
};

app.whenReady().then(() => {
  sqliteStore = new SQLiteStore(join(app.getPath('userData'), 'attendance-erp.sqlite'));
  sqliteStore.init();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('excel:save', async (_event, payload: { defaultFileName: string; buffer: ArrayBuffer }) => {
  const result = await dialog.showSaveDialog({
    title: '导出 Excel',
    defaultPath: payload.defaultFileName,
    filters: [{ name: 'Excel 工作簿', extensions: ['xlsx'] }]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true as const };
  }

  await writeFile(result.filePath, Buffer.from(payload.buffer));
  return { canceled: false as const, filePath: result.filePath };
});

ipcMain.handle('file:save-json', async (_event, payload: { defaultFileName: string; content: string }) => {
  const result = await dialog.showSaveDialog({
    title: '保存数据备份',
    defaultPath: payload.defaultFileName,
    filters: [{ name: 'JSON 文件', extensions: ['json'] }]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true as const };
  }

  await writeFile(result.filePath, payload.content, 'utf-8');
  return { canceled: false as const, filePath: result.filePath };
});

ipcMain.handle('file:open-json', async () => {
  const result = await dialog.showOpenDialog({
    title: '选择数据备份',
    properties: ['openFile'],
    filters: [{ name: 'JSON 文件', extensions: ['json'] }]
  });

  if (result.canceled || !result.filePaths[0]) {
    return { canceled: true as const };
  }

  return {
    canceled: false as const,
    filePath: result.filePaths[0],
    content: await readFile(result.filePaths[0], 'utf-8')
  };
});

ipcMain.handle('file:open-binary', async (_event, payload: { title: string; extensions: string[] }) => {
  const result = await dialog.showOpenDialog({
    title: payload.title,
    properties: ['openFile'],
    filters: [{ name: '文件', extensions: payload.extensions }]
  });

  if (result.canceled || !result.filePaths[0]) {
    return { canceled: true as const };
  }

  const buffer = await readFile(result.filePaths[0]);
  return {
    canceled: false as const,
    filePath: result.filePaths[0],
    buffer: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  };
});

ipcMain.handle('sqlite:status', async () => sqliteStore.status());

ipcMain.handle('sqlite:save-backup', async (_event, payload) => {
  await sqliteStore.save(payload);
  return sqliteStore.status();
});

ipcMain.handle('sqlite:load-backup', async () => sqliteStore.load());

ipcMain.handle('app:info', async () => ({
  name: app.getName(),
  version: app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  userDataPath: app.getPath('userData')
}));
