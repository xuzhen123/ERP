import { CheckOutlined, FormOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Select, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { writeAuditLog } from '../services/audit';
import { getApprovalSetting, resolveApproverUserId } from '../services/approvalWorkflow';
import { createCorrectionRequest } from '../services/correction';
import { db } from '../services/db';
import type { AttendanceRecord, AttendanceStatus, Employee, User } from '../types';

const abnormalStatuses: AttendanceStatus[] = ['迟到', '早退', '缺卡', '异常', '旷工'];

export const AbnormalCenterPage = ({
  user,
  accessibleEmployeeIds
}: {
  user: User;
  accessibleEmployeeIds?: string[];
}) => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [status, setStatus] = useState<AttendanceStatus>();
  const [target, setTarget] = useState<AttendanceRecord | null>(null);
  const [form] = Form.useForm<{ remark: string }>();

  const load = async () => {
    const accessible = new Set(accessibleEmployeeIds ?? [user.employeeId]);
    const allRecords = await db.attendanceRecords.orderBy('date').reverse().toArray();
    setRecords(allRecords.filter((record) => accessible.has(record.employeeId) && abnormalStatuses.includes(record.status)));
    setEmployees((await db.employees.toArray()).filter((employee) => accessible.has(employee.id)));
  };

  useEffect(() => {
    load();
  }, [accessibleEmployeeIds?.join(','), user.employeeId]);

  const employeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);
  const rows = records.filter((record) => (!status || record.status === status) && !record.abnormalHandled);

  const markHandled = async () => {
    if (!target) return;
    const values = await form.validateFields();
    await db.attendanceRecords.put({
      ...target,
      abnormalHandled: true,
      abnormalHandledAt: new Date().toISOString(),
      abnormalHandledBy: user.id,
      abnormalHandleRemark: values.remark
    });
    await writeAuditLog(user.id, '异常处理', '标记已处理', target.id, values.remark);
    message.success('异常已处理');
    setTarget(null);
    form.resetFields();
    load();
  };

  const createCorrection = async (record: AttendanceRecord) => {
    const setting = await getApprovalSetting();
    const request = createCorrectionRequest(record.employeeId, record.date, user.id, {
      clockIn: record.clockIn,
      clockOut: record.clockOut,
      reason: `异常中心发起补卡：${record.status}`,
      approverUserId: await resolveApproverUserId('correction', record.employeeId, setting)
    });
    await db.correctionRequests.put(request);
    await writeAuditLog(user.id, '异常处理', '发起补卡', record.id, request.reason);
    message.success('已发起补卡申请');
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>考勤异常中心</Typography.Title>
        <Select allowClear placeholder="异常类型" className="filter-select" value={status} onChange={setStatus} options={abnormalStatuses.map((value) => ({ value }))} />
      </div>
      <Table rowKey="id" dataSource={rows} pagination={{ pageSize: 9 }} columns={[
        { title: '日期', dataIndex: 'date' },
        { title: '员工', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '部门', render: (_, record) => employeeMap.get(record.employeeId)?.department ?? '-' },
        { title: '状态', render: (_, record) => <StatusTag value={record.status} /> },
        { title: '上班打卡', render: (_, record) => record.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN') : '-' },
        { title: '下班打卡', render: (_, record) => record.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN') : '-' },
        {
          title: '操作',
          render: (_, record) => (
            <Space>
              <Button size="small" icon={<FormOutlined />} onClick={() => createCorrection(record)}>发起补卡</Button>
              <Button size="small" icon={<CheckOutlined />} onClick={() => setTarget(record)}>标记处理</Button>
            </Space>
          )
        }
      ]} />
      <Modal title="标记异常已处理" open={Boolean(target)} onOk={markHandled} onCancel={() => setTarget(null)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="remark" label="处理备注" rules={[{ required: true, message: '请输入处理备注' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
