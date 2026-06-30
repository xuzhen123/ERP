import { createAttendanceRecord } from '../services/attendance';
import { buildDashboardMetrics } from '../services/dashboard';
import { defaultRule } from '../services/db';
import type { CorrectionRequest, Employee, LeaveOvertimeRequest } from '../types';

const employees: Employee[] = [
  { id: 'emp-1', employeeNo: 'E1', name: 'A', department: '研发部', position: '工程师', phone: '', status: '在职', hireDate: '2026-01-01' },
  { id: 'emp-2', employeeNo: 'E2', name: 'B', department: '研发部', position: '工程师', phone: '', status: '在职', hireDate: '2026-01-01' }
];

describe('dashboard metrics', () => {
  it('summarizes today and pending work', () => {
    const records = [
      createAttendanceRecord('emp-1', '2026-06-26', '2026-06-26T09:20:00.000', '2026-06-26T18:00:00.000', defaultRule)
    ];
    const leaveRequests = [{ id: 'leave-1', employeeId: 'emp-1', type: '请假', startAt: '', endAt: '', reason: '', status: '待审批', createdAt: '' }] as LeaveOvertimeRequest[];
    const correctionRequests = [{ id: 'c-1', employeeId: 'emp-1', date: '2026-06-26', reason: '', status: '待审批', applicantUserId: 'u', createdAt: '' }] as CorrectionRequest[];

    expect(buildDashboardMetrics(employees, records, leaveRequests, correctionRequests, '2026-06-26')).toMatchObject({
      activeEmployees: 2,
      todayClocked: 1,
      todayAbnormal: 1,
      pendingLeave: 1,
      pendingCorrection: 1
    });
  });
});
