import { EditOutlined } from '@ant-design/icons';
import { Button, DatePicker, Form, Input, Modal, Select, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { writeAuditLog } from '../services/audit';
import { correctAttendanceRecord } from '../services/attendance';
import { db, getAttendanceRuleForEmployee } from '../services/db';
import type { AttendanceRecord, AttendanceStatus, Employee, User } from '../types';

export const RecordsPage = ({
  canCorrect = true,
  accessibleEmployeeIds,
  user
}: {
  canCorrect?: boolean;
  accessibleEmployeeIds?: string[];
  user: User;
}) => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [status, setStatus] = useState<AttendanceStatus | undefined>(() => localStorage.getItem('records.status') as AttendanceStatus | null ?? undefined);
  const [date, setDate] = useState(() => localStorage.getItem('records.date') ?? '');
  const [keyword, setKeyword] = useState(() => localStorage.getItem('records.keyword') ?? '');
  const [editing, setEditing] = useState<AttendanceRecord | null>(null);
  const [form] = Form.useForm<{ clockIn?: string; clockOut?: string; correctionReason: string }>();

  const load = async () => {
    const allRecords = await db.attendanceRecords.orderBy('date').reverse().toArray();
    const allEmployees = await db.employees.toArray();
    const accessible = new Set(accessibleEmployeeIds ?? [user.employeeId]);
    setRecords(allRecords.filter((record) => accessible.has(record.employeeId)));
    setEmployees(allEmployees.filter((employee) => accessible.has(employee.id)));
  };

  useEffect(() => {
    load();
  }, [accessibleEmployeeIds?.join(','), user.employeeId]);

  const employeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);
  const rows = records.filter((record) => {
    const employee = employeeMap.get(record.employeeId);
    return (
      (!status || record.status === status) &&
      (!date || record.date === date) &&
      (!keyword || [employee?.employeeNo, employee?.name, employee?.department, record.status].some((value) => value?.includes(keyword)))
    );
  });

  useEffect(() => {
    if (status) localStorage.setItem('records.status', status);
    else localStorage.removeItem('records.status');
    if (date) localStorage.setItem('records.date', date);
    else localStorage.removeItem('records.date');
    if (keyword) localStorage.setItem('records.keyword', keyword);
    else localStorage.removeItem('records.keyword');
  }, [date, keyword, status]);

  const openCorrection = (record: AttendanceRecord) => {
    setEditing(record);
    form.setFieldsValue({
      clockIn: record.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN', { hour12: false }).slice(0, 5) : undefined,
      clockOut: record.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN', { hour12: false }).slice(0, 5) : undefined,
      correctionReason: record.correctionReason
    });
  };

  const toIso = (record: AttendanceRecord, time?: string) => (time ? `${record.date}T${time}:00.000` : undefined);

  const saveCorrection = async () => {
    if (!editing) return;
    const values = await form.validateFields();
    const rule = await getAttendanceRuleForEmployee(editing.employeeId, editing.date);
    const next = correctAttendanceRecord(editing, rule, {
      clockIn: toIso(editing, values.clockIn),
      clockOut: toIso(editing, values.clockOut),
      correctionReason: values.correctionReason
    });
    await db.attendanceRecords.put(next);
    await writeAuditLog(user.id, '考勤记录', '补卡修正', editing.id, values.correctionReason);
    message.success('考勤记录已修正');
    setEditing(null);
    form.resetFields();
    load();
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>考勤记录</Typography.Title>
      <div className="toolbar">
        <Input.Search allowClear placeholder="搜索工号、姓名、部门、状态" value={keyword} onChange={(event) => setKeyword(event.target.value)} onSearch={setKeyword} />
        <DatePicker placeholder="选择日期" onChange={(_value, value) => setDate(Array.isArray(value) ? value[0] : value)} />
        <Select
          allowClear
          placeholder="状态筛选"
          className="filter-select"
          onChange={setStatus}
          options={['正常', '迟到', '早退', '缺卡', '异常', '休息日'].map((value) => ({ value }))}
        />
      </div>
      <Table rowKey="id" dataSource={rows} pagination={{ pageSize: 9 }} columns={[
        { title: '日期', dataIndex: 'date' },
        { title: '工号', render: (_, record) => employeeMap.get(record.employeeId)?.employeeNo ?? '-' },
        { title: '姓名', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '部门', render: (_, record) => employeeMap.get(record.employeeId)?.department ?? '-' },
        { title: '上班打卡', render: (_, record) => record.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN') : '-' },
        { title: '下班打卡', render: (_, record) => record.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN') : '-' },
        { title: '状态', render: (_, record) => <StatusTag value={record.status} /> },
        { title: '修正原因', dataIndex: 'correctionReason', render: (value) => value || '-' },
        {
          title: '操作',
          render: (_, record) => (
            canCorrect ? (
              <Button type="link" icon={<EditOutlined />} onClick={() => openCorrection(record)}>
                补卡修正
              </Button>
            ) : '-'
          )
        }
      ]} />
      <Modal title="补卡修正" open={Boolean(editing)} onOk={saveCorrection} onCancel={() => setEditing(null)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="clockIn" label="上班打卡时间">
            <Input placeholder="09:00" />
          </Form.Item>
          <Form.Item name="clockOut" label="下班打卡时间">
            <Input placeholder="18:00" />
          </Form.Item>
          <Form.Item name="correctionReason" label="修正原因" rules={[{ required: true, message: '请输入修正原因' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
