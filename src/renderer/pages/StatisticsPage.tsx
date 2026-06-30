import { Card, Space, Statistic, Table, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../services/db';
import { summarizeAttendance } from '../services/reports';
import type { AttendanceRecord, Employee, User } from '../types';

export const StatisticsPage = ({
  user,
  accessibleEmployeeIds,
  canViewAll = true
}: {
  user: User;
  accessibleEmployeeIds?: string[];
  canViewAll?: boolean;
}) => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    const load = async () => {
      const allRecords = await db.attendanceRecords.toArray();
      const allEmployees = await db.employees.toArray();
      const accessible = new Set(canViewAll ? allEmployees.map((employee) => employee.id) : accessibleEmployeeIds ?? [user.employeeId]);
      setRecords(allRecords.filter((record) => accessible.has(record.employeeId)));
      setEmployees(allEmployees.filter((employee) => accessible.has(employee.id)));
    };
    load();
  }, [accessibleEmployeeIds?.join(','), canViewAll, user.employeeId]);

  const summary = summarizeAttendance(records);
  const rows = useMemo(
    () =>
      employees.map((employee) => {
        const employeeRecords = records.filter((record) => record.employeeId === employee.id);
        return { ...employee, ...summarizeAttendance(employeeRecords) };
      }),
    [employees, records]
  );

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>考勤统计</Typography.Title>
      <div className="metric-grid">
        <Card><Statistic title="总记录" value={summary.total} /></Card>
        <Card><Statistic title="正常" value={summary.normal} /></Card>
        <Card><Statistic title="迟到" value={summary.late} /></Card>
        <Card><Statistic title="缺卡" value={summary.missing} /></Card>
      </div>
      <Table rowKey="id" dataSource={rows} pagination={false} columns={[
        { title: '工号', dataIndex: 'employeeNo' },
        { title: '姓名', dataIndex: 'name' },
        { title: '部门', dataIndex: 'department' },
        { title: '记录数', dataIndex: 'total' },
        { title: '正常', dataIndex: 'normal' },
        { title: '迟到', dataIndex: 'late' },
        { title: '早退', dataIndex: 'earlyLeave' },
        { title: '缺卡', dataIndex: 'missing' },
        { title: '异常', dataIndex: 'abnormal' }
      ]} />
    </Space>
  );
};
