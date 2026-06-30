import type { BackupPayload } from '../types';
import { db, runWithoutChangeNotifications } from './db';

export const createBackupPayload = async (): Promise<BackupPayload> => ({
  version: 1,
  exportedAt: new Date().toISOString(),
  users: await db.users.toArray(),
  employees: await db.employees.toArray(),
  attendanceRecords: await db.attendanceRecords.toArray(),
  correctionRequests: await db.correctionRequests.toArray(),
  leaveOvertimeRequests: await db.leaveOvertimeRequests.toArray(),
  roles: await db.roles.toArray(),
  attendanceRules: await db.attendanceRules.toArray(),
  departments: await db.departments.toArray(),
  positions: await db.positions.toArray(),
  holidays: await db.holidays.toArray(),
  shifts: await db.shifts.toArray(),
  approvalHistories: await db.approvalHistories.toArray(),
  auditLogs: await db.auditLogs.toArray(),
  migrationLogs: await db.migrationLogs.toArray(),
  approvalSettings: await db.approvalSettings.toArray(),
  employeeSchedules: await db.employeeSchedules.toArray(),
  reportTemplates: await db.reportTemplates.toArray(),
  securitySettings: await db.securitySettings.toArray()
});

export const validateBackupPayload = (payload: unknown): payload is BackupPayload => {
  if (!payload || typeof payload !== 'object') return false;
  const candidate = payload as Partial<BackupPayload>;
  return (
    candidate.version === 1 &&
    Array.isArray(candidate.users) &&
    Array.isArray(candidate.employees) &&
    Array.isArray(candidate.attendanceRecords) &&
    Array.isArray(candidate.leaveOvertimeRequests) &&
    Array.isArray(candidate.roles) &&
    Array.isArray(candidate.attendanceRules)
  );
};

export const restoreBackupPayload = async (payload: BackupPayload): Promise<void> => {
  await runWithoutChangeNotifications(() =>
    db.transaction(
      'rw',
      [
        db.users,
        db.employees,
        db.roles,
        db.attendanceRules,
        db.attendanceRecords,
        db.correctionRequests,
        db.leaveOvertimeRequests,
        db.approvalHistories,
        db.departments,
        db.positions,
        db.holidays,
        db.shifts,
        db.auditLogs,
        db.migrationLogs,
        db.approvalSettings,
        db.employeeSchedules,
        db.reportTemplates,
        db.securitySettings,
        db.sessions
      ],
      async () => {
        await Promise.all([
          db.users.clear(),
          db.employees.clear(),
          db.roles.clear(),
          db.attendanceRules.clear(),
          db.attendanceRecords.clear(),
          db.correctionRequests.clear(),
          db.leaveOvertimeRequests.clear(),
          db.approvalHistories.clear(),
          db.departments.clear(),
          db.positions.clear(),
          db.holidays.clear(),
          db.shifts.clear(),
          db.auditLogs.clear(),
          db.migrationLogs.clear(),
          db.approvalSettings.clear(),
          db.employeeSchedules.clear(),
          db.reportTemplates.clear(),
          db.securitySettings.clear(),
          db.sessions.clear()
        ]);
        await db.users.bulkPut(payload.users);
        await db.employees.bulkPut(payload.employees);
        await db.roles.bulkPut(payload.roles);
        await db.attendanceRules.bulkPut(payload.attendanceRules);
        await db.attendanceRecords.bulkPut(payload.attendanceRecords);
        await db.correctionRequests.bulkPut(payload.correctionRequests ?? []);
        await db.leaveOvertimeRequests.bulkPut(payload.leaveOvertimeRequests);
        await db.approvalHistories.bulkPut(payload.approvalHistories ?? []);
        await db.departments.bulkPut(payload.departments ?? []);
        await db.positions.bulkPut(payload.positions ?? []);
        await db.holidays.bulkPut(payload.holidays ?? []);
        await db.shifts.bulkPut(payload.shifts ?? []);
        await db.auditLogs.bulkPut(payload.auditLogs ?? []);
        await db.migrationLogs.bulkPut(payload.migrationLogs ?? []);
        await db.approvalSettings.bulkPut(payload.approvalSettings ?? []);
        await db.employeeSchedules.bulkPut(payload.employeeSchedules ?? []);
        await db.reportTemplates.bulkPut(payload.reportTemplates ?? []);
        await db.securitySettings.bulkPut(payload.securitySettings ?? []);
      }
    )
  );
};
