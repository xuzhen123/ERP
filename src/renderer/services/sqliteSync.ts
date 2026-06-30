import { createBackupPayload, restoreBackupPayload, validateBackupPayload } from './backup';
import { onDatabaseChanged } from './db';

let installed = false;
let syncTimer: number | undefined;
let syncing = false;

export const getSQLiteStatus = async () => {
  if (!window.attendanceAPI?.sqliteStatus) {
    return { available: false as const, path: '', hasData: false as const, entityCount: 0 as const };
  }
  return window.attendanceAPI.sqliteStatus();
};

export const syncCurrentDataToSQLite = async () => {
  if (!window.attendanceAPI?.saveSQLiteBackup) return getSQLiteStatus();
  if (syncing) return getSQLiteStatus();
  syncing = true;
  try {
    const payload = await createBackupPayload();
    return await window.attendanceAPI.saveSQLiteBackup(payload);
  } finally {
    syncing = false;
  }
};

export const restoreFromSQLiteIfAvailable = async (): Promise<boolean> => {
  if (!window.attendanceAPI?.sqliteStatus || !window.attendanceAPI.loadSQLiteBackup) return false;
  const status = await window.attendanceAPI.sqliteStatus();
  if (!status.available || !status.hasData) return false;

  const payload = await window.attendanceAPI.loadSQLiteBackup();
  if (!validateBackupPayload(payload)) return false;

  await restoreBackupPayload(payload);
  return true;
};

export const installSQLiteAutoSync = (): void => {
  if (installed || !window.attendanceAPI?.saveSQLiteBackup) return;
  installed = true;
  onDatabaseChanged(() => {
    if (syncTimer) window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => {
      syncCurrentDataToSQLite();
    }, 700);
  });
};
