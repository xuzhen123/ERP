import type { AttendanceRecord, AttendanceSummary, Employee } from '../types';

export const summarizeAttendance = (records: AttendanceRecord[]): AttendanceSummary => ({
  total: records.length,
  normal: records.filter((record) => record.status === '正常').length,
  late: records.filter((record) => record.isLate).length,
  earlyLeave: records.filter((record) => record.isEarlyLeave).length,
  missing: records.filter((record) => record.isMissingClockIn || record.isMissingClockOut).length,
  abnormal: records.filter((record) => ['迟到', '早退', '缺卡', '异常'].includes(record.status)).length
});

export const joinEmployee = (records: AttendanceRecord[], employees: Employee[]) => {
  const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
  return records.map((record) => {
    const employee = employeeMap.get(record.employeeId);
    return {
      日期: record.date,
      工号: employee?.employeeNo ?? '-',
      姓名: employee?.name ?? '-',
      部门: employee?.department ?? '-',
      上班打卡: record.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN', { hour12: false }) : '-',
      下班打卡: record.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN', { hour12: false }) : '-',
      状态: record.status,
      迟到: record.isLate ? '是' : '否',
      早退: record.isEarlyLeave ? '是' : '否',
      缺上班卡: record.isMissingClockIn ? '是' : '否',
      缺下班卡: record.isMissingClockOut ? '是' : '否'
    };
  });
};

export const filterRecordsForReport = (
  records: AttendanceRecord[],
  type: '日报' | '月报' | '个人明细' | '异常记录',
  dateText: string,
  employeeId?: string
): AttendanceRecord[] => {
  const month = dateText.slice(0, 7);
  return records.filter((record) => {
    const matchDate = type === '日报' ? record.date === dateText : record.date.startsWith(month);
    const matchEmployee = type === '个人明细' && employeeId ? record.employeeId === employeeId : true;
    const matchAbnormal = type === '异常记录' ? ['迟到', '早退', '缺卡', '异常'].includes(record.status) : true;
    return matchDate && matchEmployee && matchAbnormal;
  });
};
