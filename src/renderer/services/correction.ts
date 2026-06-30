import type { AttendanceRecord, AttendanceRule, CorrectionRequest, CorrectionRequestStatus } from '../types';
import { correctAttendanceRecord, createAttendanceRecord } from './attendance';

export const createCorrectionRequest = (
  employeeId: string,
  date: string,
  applicantUserId: string,
  values: { clockIn?: string; clockOut?: string; reason: string; approverUserId?: string }
): CorrectionRequest => ({
  id: `correction-${crypto.randomUUID()}`,
  employeeId,
  date,
  clockIn: values.clockIn,
  clockOut: values.clockOut,
  reason: values.reason,
  status: '待审批',
  applicantUserId,
  approverUserId: values.approverUserId,
  createdAt: new Date().toISOString()
});

export const updateCorrectionStatus = (
  request: CorrectionRequest,
  status: CorrectionRequestStatus,
  approverUserId: string,
  approvalComment: string
): CorrectionRequest => ({
  ...request,
  status,
  approverUserId,
  approvalComment,
  approvedAt: ['已通过', '已拒绝'].includes(status) ? new Date().toISOString() : request.approvedAt
});

export const applyApprovedCorrection = (
  request: CorrectionRequest,
  existingRecord: AttendanceRecord | undefined,
  rule: AttendanceRule
): AttendanceRecord => {
  const base =
    existingRecord ??
    createAttendanceRecord(request.employeeId, request.date, undefined, undefined, rule);
  return correctAttendanceRecord(base, rule, {
    clockIn: request.clockIn,
    clockOut: request.clockOut,
    correctionReason: `补卡申请：${request.reason}`
  });
};
