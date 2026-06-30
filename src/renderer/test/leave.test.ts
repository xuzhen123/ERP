import { updateRequestStatus } from '../services/leave';
import type { LeaveOvertimeRequest } from '../types';

const request: LeaveOvertimeRequest = {
  id: 'req-1',
  employeeId: 'emp-1',
  type: '请假',
  startAt: '2026-06-25T09:00:00.000',
  endAt: '2026-06-25T18:00:00.000',
  reason: '测试',
  status: '待审批',
  createdAt: '2026-06-25T08:00:00.000'
};

describe('leave and overtime status', () => {
  it('approves or rejects pending requests', () => {
    expect(updateRequestStatus(request, '已通过').request.status).toBe('已通过');
    expect(updateRequestStatus(request, '已拒绝').history.action).toBe('拒绝');
    expect(updateRequestStatus(request, '已撤回').request.status).toBe('已撤回');
  });
});
