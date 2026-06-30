import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('attendanceAPI', {
  saveExcel: (payload: { defaultFileName: string; buffer: ArrayBuffer }) =>
    ipcRenderer.invoke('excel:save', payload),
  saveJson: (payload: { defaultFileName: string; content: string }) =>
    ipcRenderer.invoke('file:save-json', payload),
  openJson: () => ipcRenderer.invoke('file:open-json'),
  openBinaryFile: (payload: { title: string; extensions: string[] }) =>
    ipcRenderer.invoke('file:open-binary', payload),
  sqliteStatus: () => ipcRenderer.invoke('sqlite:status'),
  saveSQLiteBackup: (payload: unknown) => ipcRenderer.invoke('sqlite:save-backup', payload),
  loadSQLiteBackup: () => ipcRenderer.invoke('sqlite:load-backup'),
  appInfo: () => ipcRenderer.invoke('app:info')
});
