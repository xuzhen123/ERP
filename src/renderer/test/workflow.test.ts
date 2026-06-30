import { validateLogin } from '../services/auth';
import { createCorrectionRequest, applyApprovedCorrection, updateCorrectionStatus } from '../services/correction';
import { db, getDefaultRule, seedDatabase } from '../services/db';

describe('core attendance workflow', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('logs in admin, approves a correction request and updates the attendance record', async () => {
    const users = await db.users.toArray();
    const admin = await validateLogin(users, 'admin', '123456');
    expect(admin?.id).toBe('user-admin');

    const request = createCorrectionRequest('emp-admin', '2026-06-25', admin!.id, {
      clockIn: '2026-06-25T08:55:00.000',
      clockOut: '2026-06-25T18:05:00.000',
      reason: '忘记打卡，补全上下班记录'
    });
    await db.correctionRequests.put(request);
    expect((await db.correctionRequests.get(request.id))?.status).toBe('待审批');

    const approved = updateCorrectionStatus(request, '已通过', admin!.id, '情况属实');
    await db.correctionRequests.put(approved);

    const record = applyApprovedCorrection(approved, undefined, await getDefaultRule());
    await db.attendanceRecords.put(record);

    const savedRecord = await db.attendanceRecords.get(record.id);
    expect(savedRecord?.employeeId).toBe('emp-admin');
    expect(savedRecord?.status).toBe('正常');
    expect(savedRecord?.correctionReason).toContain('补卡申请');
  });
});
