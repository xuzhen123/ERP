import type { Permission } from '../types';

export type PermissionKey =
  | 'employee:view'
  | 'employee:edit'
  | 'user:manage'
  | 'attendance:clock'
  | 'attendance:view'
  | 'attendance:correct'
  | 'correction:request'
  | 'correction:approve'
  | 'leave:manage'
  | 'statistics:view'
  | 'report:export'
  | 'settings:manage'
  | 'data:manage'
  | 'audit:view'
  | 'data:all';

export const permissions: Permission[] = [
  { key: 'employee:view', name: '查看员工', group: '员工管理' },
  { key: 'employee:edit', name: '维护员工', group: '员工管理' },
  { key: 'user:manage', name: '账号管理', group: '员工管理' },
  { key: 'attendance:clock', name: '考勤打卡', group: '考勤' },
  { key: 'attendance:view', name: '查看记录', group: '考勤' },
  { key: 'attendance:correct', name: '补卡修正', group: '考勤' },
  { key: 'correction:request', name: '提交补卡', group: '考勤' },
  { key: 'correction:approve', name: '审批补卡', group: '考勤' },
  { key: 'leave:manage', name: '请假加班管理', group: '流程' },
  { key: 'statistics:view', name: '查看统计', group: '统计' },
  { key: 'report:export', name: '导出报表', group: '报表' },
  { key: 'settings:manage', name: '系统设置', group: '系统' },
  { key: 'data:manage', name: '数据导入备份', group: '系统' },
  { key: 'audit:view', name: '查看审计日志', group: '系统' },
  { key: 'data:all', name: '查看全量数据', group: '系统' }
];

export const allPermissionKeys = permissions.map((permission) => permission.key);

export const hasPermission = (permissionKeys: string[], key: PermissionKey): boolean => permissionKeys.includes(key);
