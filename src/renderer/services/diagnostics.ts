import packageJson from '../../../package.json';
import type { AuditLog, MigrationLog } from '../types';
import { db } from './db';
import { getSQLiteStatus } from './sqliteSync';

export interface DiagnosticEntityCount {
  key: string;
  label: string;
  count: number;
}

export interface DiagnosticsSnapshot {
  generatedAt: string;
  app: {
    name: string;
    version: string;
    platform?: string;
    arch?: string;
    userDataPath?: string;
  };
  runtime: {
    userAgent: string;
    language: string;
    online: boolean;
  };
  sqlite: Awaited<ReturnType<typeof getSQLiteStatus>>;
  entityCounts: DiagnosticEntityCount[];
  latestAuditLogs: AuditLog[];
  latestMigrationLogs: MigrationLog[];
}

const countTables = [
  ['users', '账号'],
  ['employees', '员工'],
  ['attendanceRecords', '考勤记录'],
  ['correctionRequests', '补卡申请'],
  ['leaveOvertimeRequests', '请假/加班'],
  ['approvalHistories', '审批历史'],
  ['roles', '角色'],
  ['attendanceRules', '考勤规则'],
  ['departments', '部门'],
  ['positions', '岗位'],
  ['holidays', '节假日调休'],
  ['shifts', '班次'],
  ['auditLogs', '审计日志'],
  ['migrationLogs', '迁移日志'],
  ['approvalSettings', '审批设置'],
  ['employeeSchedules', '员工排班'],
  ['reportTemplates', '报表模板'],
  ['securitySettings', '安全设置']
] as const;

export const collectDiagnostics = async (): Promise<DiagnosticsSnapshot> => {
  const entityCounts = await Promise.all(
    countTables.map(async ([key, label]) => ({
      key,
      label,
      count: await db.table(key).count()
    }))
  );

  const appInfo = await window.attendanceAPI?.appInfo?.();

  return {
    generatedAt: new Date().toISOString(),
    app: {
      name: appInfo?.name ?? packageJson.productName,
      version: appInfo?.version ?? packageJson.version,
      platform: appInfo?.platform,
      arch: appInfo?.arch,
      userDataPath: appInfo?.userDataPath
    },
    runtime: {
      userAgent: navigator.userAgent,
      language: navigator.language,
      online: navigator.onLine
    },
    sqlite: await getSQLiteStatus(),
    entityCounts,
    latestAuditLogs: await db.auditLogs.orderBy('createdAt').reverse().limit(20).toArray(),
    latestMigrationLogs: await db.migrationLogs.orderBy('createdAt').reverse().limit(10).toArray()
  };
};
