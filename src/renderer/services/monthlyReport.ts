import type { AttendanceRecord, AttendanceRule, Employee, LeaveOvertimeRequest, MonthlyAttendanceRow } from '../types';
import { isWorkday } from './attendance';

const hoursBetween = (startAt: string, endAt: string): number => {
  const hours = (new Date(endAt).getTime() - new Date(startAt).getTime()) / 36e5;
  return Math.max(0, Math.round(hours * 10) / 10);
};

export const countExpectedWorkdays = (month: string, rule: AttendanceRule): number => {
  const [year, monthIndex] = month.split('-').map(Number);
  const days = new Date(year, monthIndex, 0).getDate();
  let count = 0;
  for (let day = 1; day <= days; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    if (isWorkday(date, rule)) count += 1;
  }
  return count;
};

export const buildMonthlyAttendanceRows = (
  employees: Employee[],
  records: AttendanceRecord[],
  requests: LeaveOvertimeRequest[],
  rule: AttendanceRule,
  month: string
): MonthlyAttendanceRow[] => {
  const expectedWorkdays = countExpectedWorkdays(month, rule);
  return employees.map((employee) => {
    const employeeRecords = records.filter((record) => record.employeeId === employee.id && record.date.startsWith(month));
    const approvedRequests = requests.filter(
      (request) =>
        request.employeeId === employee.id &&
        request.status === '已通过' &&
        request.startAt.startsWith(month)
    );
    return {
      employeeId: employee.id,
      employeeNo: employee.employeeNo,
      name: employee.name,
      department: employee.department,
      expectedWorkdays,
      actualWorkdays: employeeRecords.filter((record) => ['正常', '迟到', '早退', '异常'].includes(record.status)).length,
      late: employeeRecords.filter((record) => record.isLate).length,
      earlyLeave: employeeRecords.filter((record) => record.isEarlyLeave).length,
      missing: employeeRecords.filter((record) => record.isMissingClockIn || record.isMissingClockOut).length,
      leaveHours: approvedRequests.filter((request) => request.type === '请假').reduce((sum, request) => sum + hoursBetween(request.startAt, request.endAt), 0),
      overtimeHours: approvedRequests.filter((request) => request.type === '加班').reduce((sum, request) => sum + hoursBetween(request.startAt, request.endAt), 0),
      abnormal: employeeRecords.filter((record) => ['迟到', '早退', '缺卡', '异常'].includes(record.status)).length
    };
  });
};
