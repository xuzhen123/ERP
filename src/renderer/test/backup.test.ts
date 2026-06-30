import { createBackupPayload, restoreBackupPayload, validateBackupPayload } from '../services/backup';
import { db, seedDatabase } from '../services/db';

describe('backup and restore', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('creates a valid backup and restores it', async () => {
    const payload = await createBackupPayload();
    expect(validateBackupPayload(payload)).toBe(true);

    await db.employees.clear();
    expect(await db.employees.count()).toBe(0);

    await restoreBackupPayload(payload);
    expect(await db.employees.count()).toBe(payload.employees.length);
    expect(await db.sessions.count()).toBe(0);
  });

  it('rejects invalid backup payloads', () => {
    expect(validateBackupPayload({ version: 1 })).toBe(false);
  });
});
