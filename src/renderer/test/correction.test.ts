import { createCorrectionRequest, applyApprovedCorrection, updateCorrectionStatus } from '../services/correction';
import { defaultRule } from '../services/db';

describe('correction request flow', () => {
  it('approves a correction request and applies it to attendance', () => {
    const request = createCorrectionRequest('emp-1', '2026-06-25', 'user-1', {
      clockIn: '2026-06-25T08:55:00.000',
      clockOut: '2026-06-25T18:05:00.000',
      reason: '忘记打卡'
    });
    const approved = updateCorrectionStatus(request, '已通过', 'user-admin', '同意');
    const record = applyApprovedCorrection(approved, undefined, defaultRule);

    expect(approved.status).toBe('已通过');
    expect(record.status).toBe('正常');
    expect(record.correctionReason).toContain('忘记打卡');
  });
});
