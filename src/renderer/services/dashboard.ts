import type { AttendanceRecord, CorrectionRequest, Employee, LeaveOvertimeRequest } from '../types';
import { formatDate } from './attendance';

export const buildDashboardMetrics = (
  employees: Employee[],
  records: AttendanceRecord[],
  leaveRequests: LeaveOvertimeRequest[],
  correctionRequests: CorrectionRequest[],
  today = formatDate()
) => {
  const todayRecords = records.filter((record) => record.date === today);
  const abnormalStatuses = ['迟到', '早退', '缺卡', '异常', '旷工'];
  return {
    activeEmployees: employees.filter((employee) => employee.status === '在职').length,
    todayClocked: new Set(todayRecords.filter((record) => record.clockIn || record.clockOut).map((record) => record.employeeId)).size,
    todayAbnormal: todayRecords.filter((record) => abnormalStatuses.includes(record.status)).length,
    pendingLeave: leaveRequests.filter((request) => request.status === '待审批').length,
    pendingCorrection: correctionRequests.filter((request) => request.status === '待审批').length,
    monthAbnormal: records.filter((record) => record.date.startsWith(today.slice(0, 7)) && abnormalStatuses.includes(record.status)).length
  };
};
