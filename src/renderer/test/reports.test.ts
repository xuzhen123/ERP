import { createAttendanceRecord } from '../services/attendance';
import { defaultRule } from '../services/db';
import { filterRecordsForReport, summarizeAttendance } from '../services/reports';

const records = [
  createAttendanceRecord('emp-1', '2026-06-25', '2026-06-25T08:58:00.000', '2026-06-25T18:02:00.000', defaultRule),
  createAttendanceRecord('emp-2', '2026-06-25', '2026-06-25T09:12:00.000', '2026-06-25T18:02:00.000', defaultRule),
  createAttendanceRecord('emp-1', '2026-06-26', '2026-06-26T08:55:00.000', undefined, defaultRule)
];

describe('reports', () => {
  it('summarizes attendance status counts', () => {
    expect(summarizeAttendance(records)).toMatchObject({ total: 3, normal: 1, late: 1, missing: 1, abnormal: 2 });
  });

  it('filters daily, personal and abnormal reports', () => {
    expect(filterRecordsForReport(records, '日报', '2026-06-25')).toHaveLength(2);
    expect(filterRecordsForReport(records, '个人明细', '2026-06-25', 'emp-1')).toHaveLength(2);
    expect(filterRecordsForReport(records, '异常记录', '2026-06-25')).toHaveLength(2);
  });
});
