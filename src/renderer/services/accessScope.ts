import type { Department, Employee, Role } from '../types';

export const getAccessibleEmployeeIds = (
  currentEmployeeId: string,
  permissionKeys: string[],
  employees: Employee[],
  departments: Department[]
): string[] => {
  if (permissionKeys.includes('data:all')) return employees.map((employee) => employee.id);

  const managedDepartmentIds = new Set(
    departments.filter((department) => department.managerEmployeeId === currentEmployeeId).map((department) => department.id)
  );
  const accessible = new Set<string>([currentEmployeeId]);

  for (const employee of employees) {
    if (employee.managerEmployeeId === currentEmployeeId) accessible.add(employee.id);
    if (employee.departmentId && managedDepartmentIds.has(employee.departmentId)) accessible.add(employee.id);
  }

  return Array.from(accessible);
};

export const getAccessibleEmployeeIdsByRole = (
  currentEmployeeId: string,
  role: Role | undefined,
  employees: Employee[],
  departments: Department[]
): string[] => {
  const permissionKeys = role?.permissions ?? [];
  const dataScope = role?.dataScope;
  if (dataScope === '全部数据' || permissionKeys.includes('data:all')) return employees.map((employee) => employee.id);
  if (dataScope === '仅本人') return [currentEmployeeId];

  const base = getAccessibleEmployeeIds(currentEmployeeId, permissionKeys, employees, departments);
  if (dataScope === '直属下属') {
    return Array.from(new Set([currentEmployeeId, ...employees.filter((employee) => employee.managerEmployeeId === currentEmployeeId).map((employee) => employee.id)]));
  }
  return base;
};

export const filterByAccessibleEmployees = <T extends { employeeId: string }>(
  rows: T[],
  accessibleEmployeeIds: string[]
): T[] => {
  const accessible = new Set(accessibleEmployeeIds);
  return rows.filter((row) => accessible.has(row.employeeId));
};
