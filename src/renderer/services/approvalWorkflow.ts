import type { ApprovalSetting, Employee, User } from '../types';
import { db, defaultApprovalSetting } from './db';

export const getApprovalSetting = async (): Promise<ApprovalSetting> =>
  (await db.approvalSettings.get('default')) ?? defaultApprovalSetting;

export const resolveDepartmentManagerUser = async (employeeId: string): Promise<User | undefined> => {
  const employee = await db.employees.get(employeeId);
  if (!employee) return undefined;
  const managerEmployeeId = employee.managerEmployeeId ?? (employee.departmentId ? (await db.departments.get(employee.departmentId))?.managerEmployeeId : undefined);
  if (!managerEmployeeId) return undefined;
  return db.users.where('employeeId').equals(managerEmployeeId).first();
};

export const resolveApproverUserId = async (
  kind: 'leave' | 'correction',
  employeeId: string,
  setting = defaultApprovalSetting
): Promise<string | undefined> => {
  if (setting.mode === '指定审批人') {
    return kind === 'leave' ? setting.leaveApproverUserId : setting.correctionApproverUserId;
  }
  return (await resolveDepartmentManagerUser(employeeId))?.id ?? (kind === 'leave' ? setting.leaveApproverUserId : setting.correctionApproverUserId);
};

export const canUserApprove = (user: User, employeeMap: Map<string, Employee>, requestEmployeeId: string, approverUserId?: string): boolean => {
  if (approverUserId && user.id === approverUserId) return true;
  const requestEmployee = employeeMap.get(requestEmployeeId);
  return requestEmployee?.managerEmployeeId === user.employeeId;
};
