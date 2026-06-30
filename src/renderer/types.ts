export type EmployeeStatus = '在职' | '离职';
export type AttendanceStatus = '正常' | '迟到' | '早退' | '缺卡' | '异常' | '休息日' | '旷工';
export type RequestType = '请假' | '加班';
export type RequestStatus = '待审批' | '已通过' | '已拒绝' | '已撤回';
export type ApprovalAction = '提交' | '通过' | '拒绝' | '撤回' | '重置';
export type CorrectionRequestStatus = '待审批' | '已通过' | '已拒绝' | '已撤回';
export type DataScope = '全部数据' | '本部门' | '直属下属' | '仅本人';

export interface User {
  id: string;
  username: string;
  password: string;
  employeeId: string;
  roleId: string;
  mustChangePassword?: boolean;
  enabled?: boolean;
}

export interface Employee {
  id: string;
  employeeNo: string;
  name: string;
  department: string;
  departmentId?: string;
  position: string;
  positionId?: string;
  managerEmployeeId?: string;
  shiftId?: string;
  phone: string;
  status: EmployeeStatus;
  hireDate: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  clockIn?: string;
  clockOut?: string;
  status: AttendanceStatus;
  isLate: boolean;
  isEarlyLeave: boolean;
  isMissingClockIn: boolean;
  isMissingClockOut: boolean;
  correctionReason?: string;
  correctedAt?: string;
  abnormalHandled?: boolean;
  abnormalHandledAt?: string;
  abnormalHandledBy?: string;
  abnormalHandleRemark?: string;
  updatedAt: string;
}

export interface LeaveOvertimeRequest {
  id: string;
  employeeId: string;
  type: RequestType;
  startAt: string;
  endAt: string;
  reason: string;
  status: RequestStatus;
  applicantUserId?: string;
  approverUserId?: string;
  approvalComment?: string;
  approvedAt?: string;
  withdrawnAt?: string;
  createdAt: string;
}

export interface ApprovalHistory {
  id: string;
  requestId: string;
  action: ApprovalAction;
  operatorUserId: string;
  comment: string;
  createdAt: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  dataScope?: DataScope;
  visibleFields?: string[];
}

export interface Permission {
  key: string;
  name: string;
  group: string;
}

export interface AttendanceRule {
  id: string;
  workStart: string;
  workEnd: string;
  lunchStart: string;
  lunchEnd: string;
  workdays: number[];
  restDays: string[];
  specialWorkdays: string[];
  lateGraceMinutes?: number;
  earlyLeaveGraceMinutes?: number;
  absentAfterMinutes?: number;
  flexibleMinutes?: number;
}

export interface Session {
  id: string;
  userId: string;
  loginAt: string;
}

export interface AttendanceSummary {
  total: number;
  normal: number;
  late: number;
  earlyLeave: number;
  missing: number;
  abnormal: number;
}

export interface Department {
  id: string;
  name: string;
  parentId?: string;
  managerEmployeeId?: string;
  enabled: boolean;
}

export interface Position {
  id: string;
  name: string;
  departmentId?: string;
  level?: string;
  enabled: boolean;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
  type: '节假日' | '调休上班';
}

export interface Shift {
  id: string;
  name: string;
  workStart: string;
  workEnd: string;
  lunchStart: string;
  lunchEnd: string;
  flexibleMinutes: number;
  enabled: boolean;
}

export interface CorrectionRequest {
  id: string;
  employeeId: string;
  date: string;
  clockIn?: string;
  clockOut?: string;
  reason: string;
  status: CorrectionRequestStatus;
  applicantUserId: string;
  approverUserId?: string;
  approvalComment?: string;
  approvedAt?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  module: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface MonthlyAttendanceRow {
  employeeId: string;
  employeeNo: string;
  name: string;
  department: string;
  expectedWorkdays: number;
  actualWorkdays: number;
  late: number;
  earlyLeave: number;
  missing: number;
  leaveHours: number;
  overtimeHours: number;
  abnormal: number;
}

export interface MigrationLog {
  id: string;
  version: number;
  name: string;
  status: '成功' | '失败';
  detail: string;
  createdAt: string;
}

export interface ApprovalSetting {
  id: 'default';
  mode: '部门主管' | '指定审批人';
  leaveApproverUserId?: string;
  correctionApproverUserId?: string;
  requireComment: boolean;
  allowApplicantWithdraw: boolean;
}

export interface EmployeeSchedule {
  id: string;
  employeeId: string;
  date: string;
  shiftId: string;
  remark?: string;
  createdAt: string;
}

export interface ReportTemplate {
  id: 'default';
  companyName: string;
  reportNoPrefix: string;
  preparedBy: string;
  footerNote: string;
}

export interface SecuritySetting {
  id: 'default';
  backupPasswordHint?: string;
  autoBackupEnabled: boolean;
  autoBackupMinutes: number;
  confirmDangerousActions: boolean;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  users: User[];
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  leaveOvertimeRequests: LeaveOvertimeRequest[];
  roles: Role[];
  attendanceRules: AttendanceRule[];
  departments?: Department[];
  positions?: Position[];
  holidays?: Holiday[];
  shifts?: Shift[];
  correctionRequests?: CorrectionRequest[];
  approvalHistories?: ApprovalHistory[];
  auditLogs?: AuditLog[];
  migrationLogs?: MigrationLog[];
  approvalSettings?: ApprovalSetting[];
  employeeSchedules?: EmployeeSchedule[];
  reportTemplates?: ReportTemplate[];
  securitySettings?: SecuritySetting[];
}
