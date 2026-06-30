import { collectDiagnostics } from '../services/diagnostics';
import { db, seedDatabase } from '../services/db';

describe('system diagnostics', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
    Object.defineProperty(window, 'attendanceAPI', {
      configurable: true,
      value: {
        sqliteStatus: async () => ({
          available: true,
          path: '/tmp/attendance-erp.sqlite',
          hasData: true,
          entityCount: 42,
          updatedAt: '2026-06-30T08:00:00.000Z',
          exists: true
        })
      }
    });
  });

  it('collects app, storage and entity health data', async () => {
    const snapshot = await collectDiagnostics();
    const employeeCount = snapshot.entityCounts.find((item) => item.key === 'employees');

    expect(snapshot.app.name).toBe('考勤ERP');
    expect(snapshot.app.version).toBeTruthy();
    expect(snapshot.sqlite.available).toBe(true);
    expect(snapshot.latestAuditLogs.length).toBeGreaterThan(0);
    expect(employeeCount?.count).toBeGreaterThanOrEqual(4);
  });
});
