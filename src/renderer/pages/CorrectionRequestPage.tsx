import { PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { writeAuditLog } from '../services/audit';
import { canUserApprove, getApprovalSetting, resolveApproverUserId } from '../services/approvalWorkflow';
import { applyApprovedCorrection, createCorrectionRequest, updateCorrectionStatus } from '../services/correction';
import { db, getAttendanceRuleForEmployee } from '../services/db';
import { isDateText, isTimeText } from '../services/validation';
import type { CorrectionRequest, CorrectionRequestStatus, Employee, User } from '../types';

export const CorrectionRequestPage = ({
  user,
  accessibleEmployeeIds,
  canApprove = false
}: {
  user: User;
  accessibleEmployeeIds?: string[];
  canApprove?: boolean;
}) => {
  const [requests, setRequests] = useState<CorrectionRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [open, setOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<{ request: CorrectionRequest; status: CorrectionRequestStatus } | null>(null);
  const [form] = Form.useForm<{ date: string; clockIn?: string; clockOut?: string; reason: string }>();
  const [actionForm] = Form.useForm<{ comment: string }>();

  const load = async () => {
    const allRequests = await db.correctionRequests.orderBy('createdAt').reverse().toArray();
    const allEmployees = await db.employees.toArray();
    const accessible = new Set(accessibleEmployeeIds ?? [user.employeeId]);
    setRequests(canApprove ? allRequests.filter((request) => accessible.has(request.employeeId)) : allRequests.filter((request) => request.employeeId === user.employeeId));
    setEmployees(canApprove ? allEmployees.filter((employee) => accessible.has(employee.id)) : allEmployees.filter((employee) => employee.id === user.employeeId));
  };

  useEffect(() => {
    load();
  }, [accessibleEmployeeIds?.join(','), canApprove, user.employeeId]);

  const employeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);
  const allEmployeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);

  const submitRequest = async () => {
    const values = await form.validateFields();
    if (!isDateText(values.date)) {
      message.error('补卡日期格式应为 YYYY-MM-DD');
      return;
    }
    if (values.clockIn && !isTimeText(values.clockIn)) {
      message.error('上班补卡时间格式应为 HH:mm');
      return;
    }
    if (values.clockOut && !isTimeText(values.clockOut)) {
      message.error('下班补卡时间格式应为 HH:mm');
      return;
    }
    const setting = await getApprovalSetting();
    const request = createCorrectionRequest(user.employeeId, values.date, user.id, {
      ...values,
      clockIn: values.clockIn ? `${values.date}T${values.clockIn}:00.000` : undefined,
      clockOut: values.clockOut ? `${values.date}T${values.clockOut}:00.000` : undefined,
      approverUserId: await resolveApproverUserId('correction', user.employeeId, setting)
    });
    await db.correctionRequests.put(request);
    await writeAuditLog(user.id, '补卡申请', '提交补卡', request.date, `${request.reason} / 审批人 ${request.approverUserId ?? '-'}`);
    message.success('补卡申请已提交');
    setOpen(false);
    form.resetFields();
    load();
  };

  const handleAction = async () => {
    if (!actionTarget) return;
    const values = await actionForm.validateFields();
    const next = updateCorrectionStatus(actionTarget.request, actionTarget.status, user.id, values.comment);
    await db.correctionRequests.put(next);
    if (next.status === '已通过') {
      const rule = await getAttendanceRuleForEmployee(next.employeeId, next.date);
      const existing = await db.attendanceRecords.get(`${next.employeeId}-${next.date}`);
      await db.attendanceRecords.put(applyApprovedCorrection(next, existing, rule));
    }
    await writeAuditLog(user.id, '补卡申请', next.status, next.id, values.comment);
    message.success('补卡申请已处理');
    setActionTarget(null);
    actionForm.resetFields();
    load();
  };

  const openAction = (request: CorrectionRequest, status: CorrectionRequestStatus) => {
    setActionTarget({ request, status });
    actionForm.setFieldsValue({ comment: '' });
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>补卡申请</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>新增补卡</Button>
      </div>
      <Table rowKey="id" dataSource={requests} pagination={{ pageSize: 8 }} columns={[
        { title: '日期', dataIndex: 'date' },
        { title: '员工', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '上班时间', dataIndex: 'clockIn', render: (value) => value || '-' },
        { title: '下班时间', dataIndex: 'clockOut', render: (value) => value || '-' },
        { title: '原因', dataIndex: 'reason' },
        { title: '状态', render: (_, record) => <StatusTag value={record.status} /> },
        { title: '审批意见', dataIndex: 'approvalComment', render: (value) => value || '-' },
        {
          title: '操作',
          render: (_, record) =>
            canApprove && record.status === '待审批' && canUserApprove(user, allEmployeeMap, record.employeeId, record.approverUserId) ? (
              <Space>
                <Button size="small" onClick={() => openAction(record, '已通过')}>通过</Button>
                <Button size="small" danger onClick={() => openAction(record, '已拒绝')}>拒绝</Button>
              </Space>
            ) : record.status === '待审批' && canApprove && !canUserApprove(user, allEmployeeMap, record.employeeId, record.approverUserId) ? '等待指定审批人' : '-'
        }
      ]} />
      <Modal title="新增补卡申请" open={open} onOk={submitRequest} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="date" label="补卡日期" rules={[{ required: true, message: '请输入补卡日期' }]}>
            <Input placeholder="2026-06-26" />
          </Form.Item>
          <Form.Item name="clockIn" label="上班补卡时间">
            <Input placeholder="09:00" />
          </Form.Item>
          <Form.Item name="clockOut" label="下班补卡时间">
            <Input placeholder="18:00" />
          </Form.Item>
          <Form.Item name="reason" label="补卡原因" rules={[{ required: true, message: '请输入补卡原因' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal title="审批补卡" open={Boolean(actionTarget)} onOk={handleAction} onCancel={() => setActionTarget(null)} destroyOnClose>
        <Form form={actionForm} layout="vertical">
          <Form.Item name="comment" label="审批意见" rules={[{ required: true, message: '请输入审批意见' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
