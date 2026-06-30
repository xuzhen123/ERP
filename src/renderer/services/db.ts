import Dexie, { type Table } from 'dexie';
import type {
  AttendanceRecord,
  AttendanceRule,
  ApprovalHistory,
  ApprovalSetting,
  AuditLog,
  CorrectionRequest,
  Department,
  Employee,
  EmployeeSchedule,
  Holiday,
  LeaveOvertimeRequest,
  MigrationLog,
  Position,
  ReportTemplate,
  Role,
  SecuritySetting,
  Session,
  Shift,
  User
} from '../types';
import { hashPassword, isPasswordHashed } from './auth';
import { createAttendanceRecord, formatDate } from './attendance';
import { allPermissionKeys } from './permissions';

type DatabaseChangeListener = () => void;

let changeNotificationSuspended = false;
const databaseChangeListeners = new Set<DatabaseChangeListener>();

const notifyDatabaseChanged = () => {
  if (changeNotificationSuspended) return;
  for (const listener of databaseChangeListeners) listener();
};

class AttendanceDatabase extends Dexie {
  users!: Table<User, string>;
  employees!: Table<Employee, string>;
  attendanceRecords!: Table<AttendanceRecord, string>;
  correctionRequests!: Table<CorrectionRequest, string>;
  leaveOvertimeRequests!: Table<LeaveOvertimeRequest, string>;
  approvalHistories!: Table<ApprovalHistory, string>;
  roles!: Table<Role, string>;
  attendanceRules!: Table<AttendanceRule, string>;
  sessions!: Table<Session, string>;
  departments!: Table<Department, string>;
  positions!: Table<Position, string>;
  holidays!: Table<Holiday, string>;
  shifts!: Table<Shift, string>;
  auditLogs!: Table<AuditLog, string>;
  migrationLogs!: Table<MigrationLog, string>;
  approvalSettings!: Table<ApprovalSetting, string>;
  employeeSchedules!: Table<EmployeeSchedule, string>;
  reportTemplates!: Table<ReportTemplate, string>;
  securitySettings!: Table<SecuritySetting, string>;

  constructor() {
    super('attendance-erp-db');
    this.version(1).stores({
      users: 'id, username, employeeId, roleId',
      employees: 'id, employeeNo, name, department, status',
      attendanceRecords: 'id, employeeId, date, status',
      leaveOvertimeRequests: 'id, employeeId, type, status, createdAt',
      roles: 'id, name',
      attendanceRules: 'id',
      sessions: 'id, userId'
    });
    this.version(2).stores({
      users: 'id, username, employeeId, roleId',
      employees: 'id, employeeNo, name, department, status',
      attendanceRecords: 'id, employeeId, date, status',
      leaveOvertimeRequests: 'id, employeeId, type, status, createdAt',
      approvalHistories: 'id, requestId, operatorUserId, createdAt',
      roles: 'id, name',
      attendanceRules: 'id',
      sessions: 'id, userId',
      departments: 'id, name, enabled',
      positions: 'id, name, departmentId, enabled',
      auditLogs: 'id, userId, module, action, createdAt'
    });
    this.version(3).stores({
      users: 'id, username, employeeId, roleId',
      employees: 'id, employeeNo, name, department, departmentId, managerEmployeeId, status',
      attendanceRecords: 'id, employeeId, date, status',
      correctionRequests: 'id, employeeId, date, status, createdAt',
      leaveOvertimeRequests: 'id, employeeId, type, status, createdAt',
      approvalHistories: 'id, requestId, operatorUserId, createdAt',
      roles: 'id, name',
      attendanceRules: 'id',
      sessions: 'id, userId',
      departments: 'id, name, parentId, managerEmployeeId, enabled',
      positions: 'id, name, departmentId, enabled',
      holidays: 'id, date, type',
      shifts: 'id, name, enabled',
      auditLogs: 'id, userId, module, action, createdAt',
      migrationLogs: 'id, version, status, createdAt'
    });
    this.version(4).stores({
      users: 'id, username, employeeId, roleId',
      employees: 'id, employeeNo, name, department, departmentId, managerEmployeeId, status',
      attendanceRecords: 'id, employeeId, date, status, abnormalHandled',
      correctionRequests: 'id, employeeId, date, status, createdAt, approverUserId',
      leaveOvertimeRequests: 'id, employeeId, type, status, createdAt, approverUserId',
      approvalHistories: 'id, requestId, operatorUserId, createdAt',
      roles: 'id, name, dataScope',
      attendanceRules: 'id',
      sessions: 'id, userId',
      departments: 'id, name, parentId, managerEmployeeId, enabled',
      positions: 'id, name, departmentId, enabled',
      holidays: 'id, date, type',
      shifts: 'id, name, enabled',
      auditLogs: 'id, userId, module, action, createdAt',
      migrationLogs: 'id, version, status, createdAt',
      approvalSettings: 'id, mode',
      employeeSchedules: 'id, employeeId, date, shiftId',
      reportTemplates: 'id',
      securitySettings: 'id'
    });
  }
}

export const db = new AttendanceDatabase();

const watchedTables = [
  db.users,
  db.employees,
  db.attendanceRecords,
  db.correctionRequests,
  db.leaveOvertimeRequests,
  db.approvalHistories,
  db.roles,
  db.attendanceRules,
  db.departments,
  db.positions,
  db.holidays,
  db.shifts,
  db.auditLogs,
  db.migrationLogs,
  db.approvalSettings,
  db.employeeSchedules,
  db.reportTemplates,
  db.securitySettings
];

for (const table of watchedTables) {
  table.hook('creating', () => {
    notifyDatabaseChanged();
  });
  table.hook('updating', () => {
    notifyDatabaseChanged();
  });
  table.hook('deleting', () => {
    notifyDatabaseChanged();
  });
}

export const onDatabaseChanged = (listener: DatabaseChangeListener): (() => void) => {
  databaseChangeListeners.add(listener);
  return () => databaseChangeListeners.delete(listener);
};

export const runWithoutChangeNotifications = async <T>(task: () => Promise<T>): Promise<T> => {
  changeNotificationSuspended = true;
  try {
    return await task();
  } finally {
    changeNotificationSuspended = false;
  }
};

export const defaultRule: AttendanceRule = {
  id: 'default',
  workStart: '09:00',
  workEnd: '18:00',
  lunchStart: '12:00',
  lunchEnd: '13:30',
  workdays: [1, 2, 3, 4, 5],
  restDays: [],
  specialWorkdays: [],
  lateGraceMinutes: 5,
  earlyLeaveGraceMinutes: 5,
  absentAfterMinutes: 180,
  flexibleMinutes: 0
};

const adminEmployee: Employee = {
  id: 'emp-admin',
  employeeNo: 'A0001',
  name: '管理员',
  department: '总经办',
  departmentId: 'dept-exec',
  position: '系统管理员',
  positionId: 'pos-admin',
  shiftId: 'shift-default',
  phone: '13800000000',
  status: '在职',
  hireDate: '2024-01-01'
};

const sampleEmployees: Employee[] = [
  adminEmployee,
  {
    id: 'emp-chen',
    employeeNo: 'E1001',
    name: '陈晓华',
    department: '人力资源部',
    departmentId: 'dept-hr',
    position: 'HR 专员',
    positionId: 'pos-hr',
    managerEmployeeId: 'emp-admin',
    shiftId: 'shift-default',
    phone: '13900001001',
    status: '在职',
    hireDate: '2024-03-12'
  },
  {
    id: 'emp-li',
    employeeNo: 'E1002',
    name: '李明',
    department: '研发部',
    departmentId: 'dept-rd',
    position: '前端工程师',
    positionId: 'pos-fe',
    managerEmployeeId: 'emp-chen',
    shiftId: 'shift-default',
    phone: '13900001002',
    status: '在职',
    hireDate: '2023-11-20'
  },
  {
    id: 'emp-wang',
    employeeNo: 'E1003',
    name: '王静',
    department: '财务部',
    departmentId: 'dept-finance',
    position: '会计',
    positionId: 'pos-accountant',
    managerEmployeeId: 'emp-chen',
    shiftId: 'shift-default',
    phone: '13900001003',
    status: '在职',
    hireDate: '2022-07-08'
  }
];

const defaultDepartments: Department[] = [
  { id: 'dept-exec', name: '总经办', managerEmployeeId: 'emp-admin', enabled: true },
  { id: 'dept-hr', name: '人力资源部', parentId: 'dept-exec', managerEmployeeId: 'emp-chen', enabled: true },
  { id: 'dept-rd', name: '研发部', parentId: 'dept-exec', managerEmployeeId: 'emp-li', enabled: true },
  { id: 'dept-finance', name: '财务部', parentId: 'dept-exec', managerEmployeeId: 'emp-wang', enabled: true },
  { id: 'dept-ops', name: '运营部', parentId: 'dept-exec', enabled: true }
];

const defaultPositions: Position[] = [
  { id: 'pos-admin', name: '系统管理员', departmentId: 'dept-exec', level: '管理', enabled: true },
  { id: 'pos-hr', name: 'HR 专员', departmentId: 'dept-hr', level: '专员', enabled: true },
  { id: 'pos-fe', name: '前端工程师', departmentId: 'dept-rd', level: '工程师', enabled: true },
  { id: 'pos-accountant', name: '会计', departmentId: 'dept-finance', level: '专员', enabled: true }
];

const defaultHolidays: Holiday[] = [
  { id: 'holiday-2026-01-01', date: '2026-01-01', name: '元旦', type: '节假日' },
  { id: 'holiday-2026-10-01', date: '2026-10-01', name: '国庆节', type: '节假日' }
];

const defaultShifts: Shift[] = [
  {
    id: 'shift-default',
    name: '标准班次',
    workStart: '09:00',
    workEnd: '18:00',
    lunchStart: '12:00',
    lunchEnd: '13:30',
    flexibleMinutes: 0,
    enabled: true
  }
];

export const defaultApprovalSetting: ApprovalSetting = {
  id: 'default',
  mode: '部门主管',
  leaveApproverUserId: 'user-admin',
  correctionApproverUserId: 'user-admin',
  requireComment: true,
  allowApplicantWithdraw: true
};

export const defaultReportTemplate: ReportTemplate = {
  id: 'default',
  companyName: '示例科技有限公司',
  reportNoPrefix: 'ATT',
  preparedBy: '人力资源部',
  footerNote: '本报表由考勤ERP本地生成，请以审批后的数据为准。'
};

export const defaultSecuritySetting: SecuritySetting = {
  id: 'default',
  backupPasswordHint: '建议定期加密备份',
  autoBackupEnabled: false,
  autoBackupMinutes: 60,
  confirmDangerousActions: true
};

const createIso = (date: string, time: string): string => `${date}T${time}:00.000`;

export const seedDatabase = async (): Promise<void> => {
  const employeeCount = await db.employees.count();
  if (employeeCount > 0) {
    await ensureDefaultPermissions();
    await ensurePasswordHashes();
    await ensureBaseDictionaries();
    await ensureSampleEmployeeUsers();
    await ensureHolidayAndShiftDefaults();
    await ensureWorkflowDefaults();
    await ensureMigrationLog();
    return;
  }

  const today = formatDate();
  const yesterday = formatDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const adminPasswordHash = await hashPassword('123456');
  const employeePasswordHash = await hashPassword('123456');

  await db.transaction(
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
      db.securitySettings
    ],
    async () => {
      await db.roles.bulkPut([
        {
          id: 'role-admin',
          name: '管理员',
          description: '拥有系统全部权限',
          permissions: allPermissionKeys,
          dataScope: '全部数据'
        },
        {
          id: 'role-hr',
          name: 'HR',
          description: '负责员工和考勤管理',
          permissions: [
            'employee:view',
            'employee:edit',
            'user:manage',
            'attendance:view',
            'attendance:correct',
            'correction:request',
            'correction:approve',
            'leave:manage',
            'statistics:view',
            'report:export',
            'data:all'
          ],
          dataScope: '全部数据'
        },
        {
          id: 'role-manager',
          name: '主管',
          description: '查看和审批部门/下属数据',
          permissions: [
            'employee:view',
            'attendance:view',
            'correction:request',
            'correction:approve',
            'leave:manage',
            'statistics:view',
            'report:export',
            'settings:manage'
          ],
          dataScope: '本部门'
        },
        {
          id: 'role-employee',
          name: '员工',
          description: '员工自助打卡与个人流程',
          permissions: ['attendance:clock', 'attendance:view', 'correction:request', 'leave:manage', 'statistics:view', 'settings:manage'],
          dataScope: '仅本人'
        }
      ]);

      await db.users.bulkPut([
        {
          id: 'user-admin',
          username: 'admin',
          password: adminPasswordHash,
          employeeId: adminEmployee.id,
          roleId: 'role-admin',
          mustChangePassword: true
        },
        {
          id: 'user-chen',
          username: 'chen',
          password: employeePasswordHash,
          employeeId: 'emp-chen',
          roleId: 'role-employee',
          mustChangePassword: true
        },
        {
          id: 'user-li',
          username: 'li',
          password: employeePasswordHash,
          employeeId: 'emp-li',
          roleId: 'role-employee',
          mustChangePassword: true
        }
      ]);

      await db.employees.bulkPut(sampleEmployees);
      await db.departments.bulkPut(defaultDepartments);
      await db.positions.bulkPut(defaultPositions);
      await db.holidays.bulkPut(defaultHolidays);
      await db.shifts.bulkPut(defaultShifts);
      await db.employeeSchedules.bulkPut([
        {
          id: `schedule-emp-admin-${today}`,
          employeeId: 'emp-admin',
          date: today,
          shiftId: 'shift-default',
          remark: '管理员默认排班',
          createdAt: new Date().toISOString()
        }
      ]);
      await db.approvalSettings.put(defaultApprovalSetting);
      await db.reportTemplates.put(defaultReportTemplate);
      await db.securitySettings.put(defaultSecuritySetting);
      await db.attendanceRules.put(defaultRule);
      await db.attendanceRecords.bulkPut([
        createAttendanceRecord('emp-chen', yesterday, createIso(yesterday, '09:04'), createIso(yesterday, '18:12'), defaultRule),
        createAttendanceRecord('emp-li', yesterday, createIso(yesterday, '08:56'), createIso(yesterday, '17:38'), defaultRule),
        createAttendanceRecord('emp-wang', yesterday, undefined, createIso(yesterday, '18:02'), defaultRule),
        createAttendanceRecord('emp-admin', today, createIso(today, '08:58'), undefined, defaultRule)
      ]);
      await db.leaveOvertimeRequests.bulkPut([
        {
          id: 'req-1',
          employeeId: 'emp-chen',
          type: '请假',
          startAt: `${today}T14:00:00.000`,
          endAt: `${today}T18:00:00.000`,
          reason: '家庭事务',
          status: '待审批',
          applicantUserId: 'user-admin',
          createdAt: new Date().toISOString()
        },
        {
          id: 'req-2',
          employeeId: 'emp-li',
          type: '加班',
          startAt: `${yesterday}T19:00:00.000`,
          endAt: `${yesterday}T21:00:00.000`,
          reason: '版本发布支持',
          status: '已通过',
          applicantUserId: 'user-admin',
          approverUserId: 'user-admin',
          approvalComment: '示例数据',
          approvedAt: new Date().toISOString(),
          createdAt: new Date().toISOString()
        }
      ]);
      await db.approvalHistories.bulkPut([
        {
          id: 'approval-req-1',
          requestId: 'req-1',
          action: '提交',
          operatorUserId: 'user-admin',
          comment: '示例请假申请',
          createdAt: new Date().toISOString()
        },
        {
          id: 'approval-req-2',
          requestId: 'req-2',
          action: '通过',
          operatorUserId: 'user-admin',
          comment: '示例审批',
          createdAt: new Date().toISOString()
        }
      ]);
      await db.auditLogs.put({
        id: 'audit-seed',
        userId: 'system',
        module: '系统',
        action: '初始化',
        target: '默认数据',
        detail: '首次启动初始化示例数据',
        createdAt: new Date().toISOString()
      });
      await db.migrationLogs.put({
        id: 'migration-v3-seed',
        version: 3,
        name: '初始化 v3 数据结构',
        status: '成功',
        detail: '补卡申请、节假日、班次、组织架构、发布信息',
        createdAt: new Date().toISOString()
      });
    }
  );
};

export const getDefaultRule = async (): Promise<AttendanceRule> => {
  const rule = await db.attendanceRules.get('default');
  if (rule) return rule;
  await db.attendanceRules.put(defaultRule);
  return defaultRule;
};

export const getAttendanceRuleForEmployee = async (employeeId: string, date?: string): Promise<AttendanceRule> => {
  const rule = await getDefaultRule();
  const employee = await db.employees.get(employeeId);
  const schedule = date
    ? await db.employeeSchedules.where('employeeId').equals(employeeId).and((item) => item.date === date).first()
    : undefined;
  const shiftId = schedule?.shiftId ?? employee?.shiftId;
  if (!shiftId) return rule;
  const shift = await db.shifts.get(shiftId);
  if (!shift || !shift.enabled) return rule;
  return {
    ...rule,
    workStart: shift.workStart,
    workEnd: shift.workEnd,
    lunchStart: shift.lunchStart,
    lunchEnd: shift.lunchEnd,
    flexibleMinutes: shift.flexibleMinutes
  };
};

export const ensureDefaultPermissions = async (): Promise<void> => {
  const adminRole = await db.roles.get('role-admin');
  if (adminRole) {
    await db.roles.put({ ...adminRole, dataScope: adminRole.dataScope ?? '全部数据', permissions: Array.from(new Set([...adminRole.permissions, ...allPermissionKeys])) });
  }
  const employeeRole = await db.roles.get('role-employee');
  if (!employeeRole) {
    await db.roles.put({
      id: 'role-employee',
      name: '员工',
      description: '员工自助打卡与个人流程',
      permissions: ['attendance:clock', 'attendance:view', 'correction:request', 'leave:manage', 'statistics:view', 'settings:manage'],
      dataScope: '仅本人'
    });
  } else {
    await db.roles.put({
      ...employeeRole,
      dataScope: employeeRole.dataScope ?? '仅本人',
      permissions: Array.from(new Set([...employeeRole.permissions, 'statistics:view', 'correction:request']))
    });
  }
  const managerRole = await db.roles.get('role-manager');
  if (!managerRole) {
    await db.roles.put({
      id: 'role-manager',
      name: '主管',
      description: '查看和审批部门/下属数据',
      permissions: [
        'employee:view',
        'attendance:view',
        'correction:request',
        'correction:approve',
        'leave:manage',
        'statistics:view',
        'report:export',
        'settings:manage'
      ],
      dataScope: '本部门'
    });
  } else if (!managerRole.dataScope) {
    await db.roles.put({ ...managerRole, dataScope: '本部门' });
  }
  const hrRole = await db.roles.get('role-hr');
  if (hrRole) {
    await db.roles.put({
      ...hrRole,
      dataScope: hrRole.dataScope ?? '全部数据',
      permissions: Array.from(new Set([...hrRole.permissions, 'correction:request', 'correction:approve', 'attendance:correct', 'report:export', 'data:all']))
    });
  }
};

export const ensurePasswordHashes = async (): Promise<void> => {
  const users = await db.users.toArray();
  await Promise.all(
    users
      .filter((user) => !isPasswordHashed(user.password))
      .map(async (user) => db.users.put({ ...user, password: await hashPassword(user.password) }))
  );
};

export const ensureBaseDictionaries = async (): Promise<void> => {
  if ((await db.departments.count()) === 0) await db.departments.bulkPut(defaultDepartments);
  if ((await db.positions.count()) === 0) await db.positions.bulkPut(defaultPositions);
};

export const ensureHolidayAndShiftDefaults = async (): Promise<void> => {
  if ((await db.holidays.count()) === 0) await db.holidays.bulkPut(defaultHolidays);
  if ((await db.shifts.count()) === 0) await db.shifts.bulkPut(defaultShifts);
};

export const ensureWorkflowDefaults = async (): Promise<void> => {
  if ((await db.approvalSettings.count()) === 0) await db.approvalSettings.put(defaultApprovalSetting);
  if ((await db.reportTemplates.count()) === 0) await db.reportTemplates.put(defaultReportTemplate);
  if ((await db.securitySettings.count()) === 0) await db.securitySettings.put(defaultSecuritySetting);
};

export const ensureMigrationLog = async (): Promise<void> => {
  if (!(await db.migrationLogs.get('migration-v4'))) {
    await db.migrationLogs.put({
      id: 'migration-v4',
      version: 4,
      name: '升级到 v4 工作流增强',
      status: '成功',
      detail: '启用审批配置、员工排班、报表模板、安全设置和异常处理状态',
      createdAt: new Date().toISOString()
    });
  }
  if (!(await db.migrationLogs.get('migration-v3'))) {
    await db.migrationLogs.put({
      id: 'migration-v3',
      version: 3,
      name: '升级到 v3 业务结构',
      status: '成功',
      detail: '启用补卡申请、节假日调休、班次规则、组织架构、迁移日志',
      createdAt: new Date().toISOString()
    });
  }
};

export const ensureSampleEmployeeUsers = async (): Promise<void> => {
  const employeePasswordHash = await hashPassword('123456');
  const users = await db.users.toArray();
  const usernames = new Set(users.map((user) => user.username));
  const sampleUsers: User[] = [];
  if (!usernames.has('chen') && (await db.employees.get('emp-chen'))) {
    sampleUsers.push({
      id: 'user-chen',
      username: 'chen',
      password: employeePasswordHash,
      employeeId: 'emp-chen',
      roleId: 'role-employee',
      mustChangePassword: true,
      enabled: true
    });
  }
  if (!usernames.has('li') && (await db.employees.get('emp-li'))) {
    sampleUsers.push({
      id: 'user-li',
      username: 'li',
      password: employeePasswordHash,
      employeeId: 'emp-li',
      roleId: 'role-employee',
      mustChangePassword: true,
      enabled: true
    });
  }
  if (sampleUsers.length > 0) await db.users.bulkPut(sampleUsers);
};
