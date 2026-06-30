import type { ApprovalAction, ApprovalHistory, LeaveOvertimeRequest, RequestStatus } from '../types';

const transitions: Record<RequestStatus, RequestStatus[]> = {
  待审批: ['已通过', '已拒绝', '已撤回'],
  已通过: [],
  已拒绝: [],
  已撤回: ['待审批']
};

export const canTransitionRequest = (from: RequestStatus, to: RequestStatus): boolean =>
  from === to || transitions[from].includes(to);

const actionByStatus: Record<RequestStatus, ApprovalAction> = {
  待审批: '重置',
  已通过: '通过',
  已拒绝: '拒绝',
  已撤回: '撤回'
};

export const updateRequestStatus = (
  request: LeaveOvertimeRequest,
  status: RequestStatus,
  operatorUserId = 'system',
  comment = ''
): { request: LeaveOvertimeRequest; history: ApprovalHistory } => {
  if (!canTransitionRequest(request.status, status)) {
    throw new Error(`不能从${request.status}变更为${status}`);
  }
  const now = new Date().toISOString();
  return {
    request: {
      ...request,
      status,
      approverUserId: ['已通过', '已拒绝'].includes(status) ? operatorUserId : request.approverUserId,
      approvalComment: comment || request.approvalComment,
      approvedAt: ['已通过', '已拒绝'].includes(status) ? now : request.approvedAt,
      withdrawnAt: status === '已撤回' ? now : request.withdrawnAt
    },
    history: {
      id: `approval-${crypto.randomUUID()}`,
      requestId: request.id,
      action: actionByStatus[status],
      operatorUserId,
      comment,
      createdAt: now
    }
  };
};
