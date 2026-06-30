import { correctAttendanceRecord, createAttendanceRecord, evaluateAttendance, isWorkday, updateClock } from '../services/attendance';
import { defaultRule } from '../services/db';

describe('attendance rules', () => {
  it('detects workdays and rest days', () => {
    expect(isWorkday('2026-06-25', defaultRule)).toBe(true);
    expect(isWorkday('2026-06-27', defaultRule)).toBe(false);
  });

  it('marks normal, late, early leave and missing clock cases', () => {
    expect(
      evaluateAttendance(
        { date: '2026-06-25', clockIn: '2026-06-25T08:59:00.000', clockOut: '2026-06-25T18:01:00.000' },
        defaultRule
      ).status
    ).toBe('正常');
    expect(
      evaluateAttendance(
        { date: '2026-06-25', clockIn: '2026-06-25T09:06:00.000', clockOut: '2026-06-25T18:01:00.000' },
        defaultRule
      ).status
    ).toBe('迟到');
    expect(
      evaluateAttendance(
        { date: '2026-06-25', clockIn: '2026-06-25T08:59:00.000', clockOut: '2026-06-25T17:54:00.000' },
        defaultRule
      ).status
    ).toBe('早退');
    expect(evaluateAttendance({ date: '2026-06-25', clockOut: '2026-06-25T18:01:00.000' }, defaultRule).status).toBe('缺卡');
  });

  it('updates clock-in first and clock-out second', () => {
    const first = updateClock(undefined, 'emp-admin', defaultRule, new Date('2026-06-25T08:58:00'));
    expect(first.clockIn).toBeTruthy();
    expect(first.clockOut).toBeUndefined();

    const second = updateClock(first, 'emp-admin', defaultRule, new Date('2026-06-25T18:05:00'));
    expect(second.clockOut).toBeTruthy();
    expect(second.status).toBe('正常');
  });

  it('creates missing clock records', () => {
    const record = createAttendanceRecord('emp-admin', '2026-06-25', undefined, '2026-06-25T18:05:00.000', defaultRule);
    expect(record.isMissingClockIn).toBe(true);
    expect(record.status).toBe('缺卡');
  });

  it('uses grace minutes and absent threshold', () => {
    const rule = { ...defaultRule, lateGraceMinutes: 5, absentAfterMinutes: 180 };
    expect(
      evaluateAttendance(
        { date: '2026-06-25', clockIn: '2026-06-25T09:04:00.000', clockOut: '2026-06-25T18:00:00.000' },
        rule
      ).status
    ).toBe('正常');
    expect(
      evaluateAttendance(
        { date: '2026-06-25', clockIn: '2026-06-25T12:00:00.000', clockOut: '2026-06-25T18:00:00.000' },
        rule
      ).status
    ).toBe('旷工');
  });

  it('corrects missing clock records and recalculates status', () => {
    const record = createAttendanceRecord('emp-admin', '2026-06-25', undefined, '2026-06-25T18:05:00.000', defaultRule);
    const corrected = correctAttendanceRecord(record, defaultRule, {
      clockIn: '2026-06-25T08:55:00.000',
      clockOut: '2026-06-25T18:05:00.000',
      correctionReason: '员工忘记打上班卡'
    });

    expect(corrected.status).toBe('正常');
    expect(corrected.correctionReason).toBe('员工忘记打上班卡');
    expect(corrected.correctedAt).toBeTruthy();
  });
});
