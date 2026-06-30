import { Alert, Card, Space, Statistic, Table, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { db } from '../services/db';
import { buildDashboardMetrics } from '../services/dashboard';
import type { AttendanceRecord, CorrectionRequest, Employee, LeaveOvertimeRequest } from '../types';

export const DashboardPage = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveOvertimeRequest[]>([]);
  const [correctionRequests, setCorrectionRequests] = useState<CorrectionRequest[]>([]);

  useEffect(() => {
    const load = async () => {
      setEmployees(await db.employees.toArray());
      setRecords(await db.attendanceRecords.toArray());
      setLeaveRequests(await db.leaveOvertimeRequests.toArray());
      setCorrectionRequests(await db.correctionRequests.toArray());
    };
    load();
  }, []);

  const metrics = buildDashboardMetrics(employees, records, leaveRequests, correctionRequests);
  const latestAbnormal = records
    .filter((record) => ['迟到', '早退', '缺卡', '异常', '旷工'].includes(record.status))
    .slice(-8)
    .reverse();
  const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>首页仪表盘</Typography.Title>
      <Alert type="info" showIcon message="今日考勤、待审批和异常趋势会随本地数据实时更新。" />
      <div className="metric-grid">
        <Card><Statistic title="在职员工" value={metrics.activeEmployees} /></Card>
        <Card><Statistic title="今日已打卡" value={metrics.todayClocked} /></Card>
        <Card><Statistic title="今日异常" value={metrics.todayAbnormal} /></Card>
        <Card><Statistic title="待审批" value={metrics.pendingLeave + metrics.pendingCorrection} /></Card>
      </div>
      <div className="metric-grid">
        <Card><Statistic title="待审批请假/加班" value={metrics.pendingLeave} /></Card>
        <Card><Statistic title="待审批补卡" value={metrics.pendingCorrection} /></Card>
        <Card><Statistic title="本月异常" value={metrics.monthAbnormal} /></Card>
        <Card><Statistic title="员工覆盖率" value={metrics.activeEmployees ? Math.round((metrics.todayClocked / metrics.activeEmployees) * 100) : 0} suffix="%" /></Card>
      </div>
      <Table rowKey="id" dataSource={latestAbnormal} pagination={false} columns={[
        { title: '日期', dataIndex: 'date' },
        { title: '员工', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '部门', render: (_, record) => employeeMap.get(record.employeeId)?.department ?? '-' },
        { title: '状态', dataIndex: 'status' }
      ]} />
    </Space>
  );
};
