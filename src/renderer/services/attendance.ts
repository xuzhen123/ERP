import type { AttendanceRecord, AttendanceRule, AttendanceStatus } from '../types';

const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const timeOf = (iso: string): string => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const addMinutes = (time: string, minutes: number): number => toMinutes(time) + minutes;

export const formatDate = (date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const isWorkday = (dateText: string, rule: AttendanceRule): boolean => {
  if (rule.specialWorkdays.includes(dateText)) return true;
  if (rule.restDays.includes(dateText)) return false;
  const day = new Date(`${dateText}T00:00:00`).getDay();
  return rule.workdays.includes(day);
};

export const evaluateAttendance = (
  record: Pick<AttendanceRecord, 'date' | 'clockIn' | 'clockOut'>,
  rule: AttendanceRule
): Pick<
  AttendanceRecord,
  'status' | 'isLate' | 'isEarlyLeave' | 'isMissingClockIn' | 'isMissingClockOut'
> => {
  if (!isWorkday(record.date, rule)) {
    return {
      status: '休息日',
      isLate: false,
      isEarlyLeave: false,
      isMissingClockIn: false,
      isMissingClockOut: false
    };
  }

  const isMissingClockIn = !record.clockIn;
  const isMissingClockOut = !record.clockOut;
  const clockInMinutes = record.clockIn ? toMinutes(timeOf(record.clockIn)) : undefined;
  const clockOutMinutes = record.clockOut ? toMinutes(timeOf(record.clockOut)) : undefined;
  const lateGraceMinutes = (rule.lateGraceMinutes ?? 0) + (rule.flexibleMinutes ?? 0);
  const earlyLeaveGraceMinutes = rule.earlyLeaveGraceMinutes ?? 0;
  const absentAfterMinutes = rule.absentAfterMinutes ?? 180;
  const isLate = Boolean(clockInMinutes !== undefined && clockInMinutes > addMinutes(rule.workStart, lateGraceMinutes));
  const isEarlyLeave = Boolean(clockOutMinutes !== undefined && clockOutMinutes < addMinutes(rule.workEnd, -earlyLeaveGraceMinutes));
  const isAbsent = Boolean(
    clockInMinutes !== undefined && clockInMinutes >= addMinutes(rule.workStart, absentAfterMinutes)
  );

  let status: AttendanceStatus = '正常';
  if (isAbsent) status = '旷工';
  else if (isMissingClockIn || isMissingClockOut) status = '缺卡';
  else if (isLate && isEarlyLeave) status = '异常';
  else if (isLate) status = '迟到';
  else if (isEarlyLeave) status = '早退';

  return { status, isLate, isEarlyLeave, isMissingClockIn, isMissingClockOut };
};

export const createAttendanceRecord = (
  employeeId: string,
  date: string,
  clockIn: string | undefined,
  clockOut: string | undefined,
  rule: AttendanceRule
): AttendanceRecord => {
  const flags = evaluateAttendance({ date, clockIn, clockOut }, rule);
  return {
    id: `${employeeId}-${date}`,
    employeeId,
    date,
    clockIn,
    clockOut,
    ...flags,
    updatedAt: new Date().toISOString()
  };
};

export const updateClock = (
  record: AttendanceRecord | undefined,
  employeeId: string,
  rule: AttendanceRule,
  now = new Date()
): AttendanceRecord => {
  const date = formatDate(now);
  const current = record ?? createAttendanceRecord(employeeId, date, undefined, undefined, rule);
  const next = current.clockIn ? { ...current, clockOut: now.toISOString() } : { ...current, clockIn: now.toISOString() };
  const flags = evaluateAttendance(next, rule);
  return { ...next, ...flags, updatedAt: new Date().toISOString() };
};

export const correctAttendanceRecord = (
  record: AttendanceRecord,
  rule: AttendanceRule,
  values: { clockIn?: string; clockOut?: string; correctionReason: string }
): AttendanceRecord => {
  const next = {
    ...record,
    clockIn: values.clockIn || undefined,
    clockOut: values.clockOut || undefined,
    correctionReason: values.correctionReason.trim(),
    correctedAt: new Date().toISOString()
  };
  const flags = evaluateAttendance(next, rule);
  return { ...next, ...flags, updatedAt: new Date().toISOString() };
};
