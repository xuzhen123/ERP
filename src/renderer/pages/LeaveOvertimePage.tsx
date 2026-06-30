import { PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Select, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { writeAuditLog } from '../services/audit';
import { canUserApprove, getApprovalSetting, resolveApproverUserId } from '../services/approvalWorkflow';
import { db } from '../services/db';
import { updateRequestStatus } from '../services/leave';
import type { ApprovalHistory, Employee, LeaveOvertimeRequest, RequestStatus, User } from '../types';

export const LeaveOvertimePage = ({
  user,
  accessibleEmployeeIds,
  canApprove = true
}: {
  user: User;
  accessibleEmployeeIds?: string[];
  canApprove?: boolean;
}) => {
  const [requests, setRequests] = useState<LeaveOvertimeRequest[]>([]);
  const [histories, setHistories] = useState<ApprovalHistory[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [open, setOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<{ request: LeaveOvertimeRequest; status: RequestStatus } | null>(null);
  const [form] = Form.useForm<LeaveOvertimeRequest>();
  const [actionForm] = Form.useForm<{ comment: string }>();

  const load = async () => {
    const allRequests = await db.leaveOvertimeRequests.orderBy('createdAt').reverse().toArray();
    const accessible = new Set(accessibleEmployeeIds ?? [user.employeeId]);
    setRequests(canApprove ? allRequests.filter((request) => accessible.has(request.employeeId)) : allRequests.filter((request) => request.employeeId === user.employeeId));
    setHistories(await db.approvalHistories.orderBy('createdAt').reverse().toArray());
    const allEmployees = await db.employees.toArray();
    setEmployees(canApprove ? allEmployees.filter((employee) => accessible.has(employee.id)) : allEmployees.filter((employee) => employee.id === user.employeeId));
  };

  useEffect(() => {
    load();
  }, [accessibleEmployeeIds?.join(','), canApprove, user.employeeId]);

  const employeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);

  const handleCreate = async () => {
    const values = await form.validateFields();
    const requestId = `req-${crypto.randomUUID()}`;
    const employeeId = canApprove ? values.employeeId : user.employeeId;
    const setting = await getApprovalSetting();
    await db.leaveOvertimeRequests.put({
      ...values,
      id: requestId,
      employeeId,
      status: '待审批',
      applicantUserId: user.id,
      approverUserId: await resolveApproverUserId('leave', employeeId, setting),
      createdAt: new Date().toISOString()
    });
    await db.approvalHistories.put({
      id: `approval-${crypto.randomUUID()}`,
      requestId,
      action: '提交',
      operatorUserId: user.id,
      comment: values.reason,
      createdAt: new Date().toISOString()
    });
    await writeAuditLog(user.id, '请假加班', '新增申请', values.type, values.reason);
    message.success('记录已新增');
    setOpen(false);
    form.resetFields();
    load();
  };

  const handleStatus = async () => {
    if (!actionTarget) return;
    const values = await actionForm.validateFields();
    try {
      const result = updateRequestStatus(actionTarget.request, actionTarget.status, user.id, values.comment);
      await db.leaveOvertimeRequests.put(result.request);
      await db.approvalHistories.put(result.history);
      await writeAuditLog(user.id, '请假加班', result.history.action, actionTarget.request.id, values.comment);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '状态更新失败');
      return;
    }
    message.success('状态已更新');
    setActionTarget(null);
    actionForm.resetFields();
    load();
  };

  const openAction = (request: LeaveOvertimeRequest, status: RequestStatus) => {
    setActionTarget({ request, status });
    actionForm.setFieldsValue({ comment: '' });
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>请假 / 加班</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          新增记录
        </Button>
      </div>
      <Table rowKey="id" dataSource={requests} pagination={{ pageSize: 8 }} expandable={{
        expandedRowRender: (record) => (
          <Space direction="vertical">
            {histories.filter((history) => history.requestId === record.id).map((history) => (
              <Typography.Text key={history.id}>
                {history.createdAt} / {history.action} / {history.comment || '-'}
              </Typography.Text>
            ))}
          </Space>
        )
      }} columns={[
        { title: '类型', dataIndex: 'type' },
        { title: '员工', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '开始时间', dataIndex: 'startAt' },
        { title: '结束时间', dataIndex: 'endAt' },
        { title: '原因', dataIndex: 'reason' },
        { title: '审批意见', dataIndex: 'approvalComment', render: (value) => value || '-' },
        { title: '状态', render: (_, record) => <StatusTag value={record.status} /> },
        {
          title: '操作',
          render: (_, record) => {
            const isApplicant = record.applicantUserId === user.id;
            const canProcess = canApprove && canUserApprove(user, employeeMap, record.employeeId, record.approverUserId);
            if (record.status !== '待审批') return '-';
            return (
              <Space>
                {canProcess ? <Button size="small" onClick={() => openAction(record, '已通过')}>通过</Button> : null}
                {canProcess ? <Button size="small" danger onClick={() => openAction(record, '已拒绝')}>拒绝</Button> : null}
                {isApplicant ? <Button size="small" onClick={() => openAction(record, '已撤回')}>撤回</Button> : null}
              </Space>
            );
          }
        }
      ]} />
      <Modal title="新增请假 / 加班" open={open} onOk={handleCreate} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical" initialValues={{ type: '请假' }}>
          <Form.Item name="type" label="类型" rules={[{ required: true }]}>
            <Select options={[{ value: '请假' }, { value: '加班' }]} />
          </Form.Item>
          {canApprove ? (
            <Form.Item name="employeeId" label="员工" rules={[{ required: true, message: '请选择员工' }]}>
              <Select options={employees.map((employee) => ({ label: `${employee.name}（${employee.employeeNo}）`, value: employee.id }))} />
            </Form.Item>
          ) : null}
          <Form.Item name="startAt" label="开始时间" rules={[{ required: true, message: '请输入开始时间' }]}>
            <Input placeholder="2026-01-01 09:00" />
          </Form.Item>
          <Form.Item name="endAt" label="结束时间" rules={[{ required: true, message: '请输入结束时间' }]}>
            <Input placeholder="2026-01-01 18:00" />
          </Form.Item>
          <Form.Item name="reason" label="原因" rules={[{ required: true, message: '请输入原因' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal title="审批处理" open={Boolean(actionTarget)} onOk={handleStatus} onCancel={() => setActionTarget(null)} destroyOnClose>
        <Form form={actionForm} layout="vertical">
          <Form.Item name="comment" label="审批意见" rules={[{ required: true, message: '请输入审批意见' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
