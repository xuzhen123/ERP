import { Card, Space, Table, Timeline, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { db } from '../services/db';
import { summarizeAttendance } from '../services/reports';
import type { AttendanceRecord, CorrectionRequest, Employee, LeaveOvertimeRequest, User } from '../types';

export const SelfServicePage = ({ user }: { user: User }) => {
  const [employee, setEmployee] = useState<Employee>();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveOvertimeRequest[]>([]);
  const [correctionRequests, setCorrectionRequests] = useState<CorrectionRequest[]>([]);

  useEffect(() => {
    const load = async () => {
      setEmployee(await db.employees.get(user.employeeId));
      setRecords((await db.attendanceRecords.where('employeeId').equals(user.employeeId).toArray()).sort((a, b) => b.date.localeCompare(a.date)));
      setLeaveRequests((await db.leaveOvertimeRequests.where('employeeId').equals(user.employeeId).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setCorrectionRequests((await db.correctionRequests.where('employeeId').equals(user.employeeId).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    };
    load();
  }, [user.employeeId]);

  const summary = summarizeAttendance(records);
  const timelineItems = useMemo(
    () => [
      ...leaveRequests.map((request) => ({ children: `${request.createdAt} / ${request.type} / ${request.status} / ${request.reason}` })),
      ...correctionRequests.map((request) => ({ children: `${request.createdAt} / 补卡 / ${request.status} / ${request.reason}` }))
    ].slice(0, 8),
    [correctionRequests, leaveRequests]
  );

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>员工自助中心</Typography.Title>
      <div className="metric-grid">
        <Card title="个人信息">{employee?.name ?? '-'} / {employee?.department ?? '-'} / {employee?.position ?? '-'}</Card>
        <Card title="正常">{summary.normal}</Card>
        <Card title="迟到">{summary.late}</Card>
        <Card title="缺卡">{summary.missing}</Card>
      </div>
      <Table rowKey="id" dataSource={records.slice(0, 10)} pagination={false} columns={[
        { title: '日期', dataIndex: 'date' },
        { title: '上班打卡', render: (_, record) => record.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN') : '-' },
        { title: '下班打卡', render: (_, record) => record.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN') : '-' },
        { title: '状态', render: (_, record) => <StatusTag value={record.status} /> }
      ]} />
      <div className="settings-panel diagnostics-panel">
        <Typography.Title level={4}>申请进度</Typography.Title>
        <Timeline items={timelineItems.length > 0 ? timelineItems : [{ children: '暂无申请记录' }]} />
      </div>
    </Space>
  );
};
