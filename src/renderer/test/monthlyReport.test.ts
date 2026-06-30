import { createAttendanceRecord } from '../services/attendance';
import { defaultRule } from '../services/db';
import { buildMonthlyAttendanceRows, countExpectedWorkdays } from '../services/monthlyReport';
import type { Employee, LeaveOvertimeRequest } from '../types';

const employees: Employee[] = [
  {
    id: 'emp-1',
    employeeNo: 'E1',
    name: '测试员工',
    department: '研发部',
    position: '工程师',
    phone: '',
    status: '在职',
    hireDate: '2026-01-01'
  }
];

const requests: LeaveOvertimeRequest[] = [
  {
    id: 'req-leave',
    employeeId: 'emp-1',
    type: '请假',
    startAt: '2026-06-25T09:00:00.000',
    endAt: '2026-06-25T13:00:00.000',
    reason: '测试请假',
    status: '已通过',
    createdAt: '2026-06-20T09:00:00.000'
  },
  {
    id: 'req-overtime',
    employeeId: 'emp-1',
    type: '加班',
    startAt: '2026-06-25T19:00:00.000',
    endAt: '2026-06-25T21:30:00.000',
    reason: '测试加班',
    status: '已通过',
    createdAt: '2026-06-20T09:00:00.000'
  }
];

describe('monthly report', () => {
  it('counts expected workdays by attendance rule', () => {
    expect(countExpectedWorkdays('2026-06', defaultRule)).toBe(22);
  });

  it('builds monthly attendance rows with leave and overtime hours', () => {
    const rows = buildMonthlyAttendanceRows(
      employees,
      [
        createAttendanceRecord('emp-1', '2026-06-24', '2026-06-24T09:06:00.000', '2026-06-24T18:00:00.000', defaultRule),
        createAttendanceRecord('emp-1', '2026-06-25', '2026-06-25T08:55:00.000', undefined, defaultRule)
      ],
      requests,
      defaultRule,
      '2026-06'
    );

    expect(rows[0]).toMatchObject({
      expectedWorkdays: 22,
      actualWorkdays: 1,
      late: 1,
      missing: 1,
      leaveHours: 4,
      overtimeHours: 2.5,
      abnormal: 2
    });
  });
});
