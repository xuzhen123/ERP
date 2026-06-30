import { getAccessibleEmployeeIdsByRole } from '../services/accessScope';
import { getApprovalSetting, resolveApproverUserId } from '../services/approvalWorkflow';
import { db, getAttendanceRuleForEmployee, seedDatabase } from '../services/db';
import { decryptBackupPayload, encryptBackupPayload, isEncryptedBackupPayload } from '../services/secureBackup';

describe('workflow enhancements', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('resolves approvers from workflow settings', async () => {
    const setting = await getApprovalSetting();
    const approver = await resolveApproverUserId('leave', 'emp-chen', setting);

    expect(approver).toBe('user-admin');
  });

  it('uses employee schedule shifts before employee default shifts', async () => {
    await db.shifts.put({
      id: 'shift-late',
      name: '晚班',
      workStart: '13:00',
      workEnd: '22:00',
      lunchStart: '17:00',
      lunchEnd: '18:00',
      flexibleMinutes: 10,
      enabled: true
    });
    await db.employeeSchedules.put({
      id: 'emp-admin-2026-06-30',
      employeeId: 'emp-admin',
      date: '2026-06-30',
      shiftId: 'shift-late',
      createdAt: '2026-06-30T08:00:00.000Z'
    });

    const rule = await getAttendanceRuleForEmployee('emp-admin', '2026-06-30');

    expect(rule.workStart).toBe('13:00');
    expect(rule.flexibleMinutes).toBe(10);
  });

  it('filters accessible employees by role data scope', async () => {
    const employees = await db.employees.toArray();
    const departments = await db.departments.toArray();

    expect(
      getAccessibleEmployeeIdsByRole('emp-chen', { id: 'role', name: '主管', description: '', permissions: [], dataScope: '直属下属' }, employees, departments).sort()
    ).toEqual(['emp-chen', 'emp-li', 'emp-wang']);
    expect(
      getAccessibleEmployeeIdsByRole('emp-chen', { id: 'role', name: '员工', description: '', permissions: [], dataScope: '仅本人' }, employees, departments)
    ).toEqual(['emp-chen']);
  });

  it('encrypts and decrypts backup payloads with a password', async () => {
    const encrypted = await encryptBackupPayload({ ok: true }, 'secret');
    const decrypted = await decryptBackupPayload(encrypted, 'secret');

    expect(isEncryptedBackupPayload(encrypted)).toBe(true);
    expect(decrypted).toEqual({ ok: true });
  });
});
