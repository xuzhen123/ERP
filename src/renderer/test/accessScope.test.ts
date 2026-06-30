import { getAccessibleEmployeeIds } from '../services/accessScope';
import type { Department, Employee } from '../types';

const employees: Employee[] = [
  { id: 'manager', employeeNo: 'M', name: '主管', department: '研发部', departmentId: 'dept-rd', position: '经理', phone: '', status: '在职', hireDate: '2026-01-01' },
  { id: 'subordinate', employeeNo: 'S', name: '下属', department: '研发部', departmentId: 'dept-rd', position: '工程师', managerEmployeeId: 'manager', phone: '', status: '在职', hireDate: '2026-01-01' },
  { id: 'other', employeeNo: 'O', name: '其他', department: '财务部', departmentId: 'dept-finance', position: '会计', phone: '', status: '在职', hireDate: '2026-01-01' }
];

const departments: Department[] = [
  { id: 'dept-rd', name: '研发部', managerEmployeeId: 'manager', enabled: true },
  { id: 'dept-finance', name: '财务部', enabled: true }
];

describe('access scope', () => {
  it('returns all employees with full data permission', () => {
    expect(getAccessibleEmployeeIds('manager', ['data:all'], employees, departments)).toHaveLength(3);
  });

  it('returns self and managed employees for managers', () => {
    expect(getAccessibleEmployeeIds('manager', [], employees, departments).sort()).toEqual(['manager', 'subordinate']);
  });
});
