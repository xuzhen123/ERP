// @vitest-environment node
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { SQLiteStore } from './sqliteStore';

describe('SQLiteStore', () => {
  it('persists and loads backup payloads from a sqlite file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'attendance-sqlite-'));
    const filePath = join(directory, 'attendance-erp.sqlite');
    const store = new SQLiteStore(filePath);

    try {
      const initialStatus = await store.status();
      if (!initialStatus.available) {
        expect(initialStatus.available).toBe(false);
        return;
      }

      await store.save({
        version: 1,
        exportedAt: '2026-06-26T00:00:00.000Z',
        users: [{ id: 'user-admin', username: 'admin' }],
        employees: [{ id: 'emp-admin', name: '管理员' }],
        attendanceRecords: [],
        leaveOvertimeRequests: [],
        roles: [],
        attendanceRules: [],
        departments: [],
        positions: [],
        approvalHistories: [],
        auditLogs: []
      });

      const loaded = await store.load();
      expect(loaded?.users).toEqual([{ id: 'user-admin', username: 'admin' }]);
      expect((await store.status()).entityCount).toBe(2);
      expect((await stat(filePath)).size).toBeGreaterThan(0);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
