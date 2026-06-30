import { ClockCircleOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Space, Statistic, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { updateClock } from '../services/attendance';
import { db, getAttendanceRuleForEmployee } from '../services/db';
import type { AttendanceRecord, Employee, User } from '../types';

export const AttendancePage = ({ user }: { user: User }) => {
  const [employee, setEmployee] = useState<Employee>();
  const [record, setRecord] = useState<AttendanceRecord>();

  const load = async () => {
    const currentEmployee = await db.employees.get(user.employeeId);
    const today = new Date().toISOString().slice(0, 10);
    const todayRecord = await db.attendanceRecords.get(`${user.employeeId}-${today}`);
    setEmployee(currentEmployee);
    setRecord(todayRecord);
  };

  useEffect(() => {
    load();
  }, [user.employeeId]);

  const handleClock = async () => {
    const rule = await getAttendanceRuleForEmployee(user.employeeId);
    const next = updateClock(record, user.employeeId, rule);
    await db.attendanceRecords.put(next);
    setRecord(next);
    message.success(record?.clockIn ? '下班打卡成功' : '上班打卡成功');
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <div>
          <Typography.Title level={2}>考勤打卡</Typography.Title>
          <Typography.Text type="secondary">当前仅支持管理员本人打卡</Typography.Text>
        </div>
        <Button type="primary" size="large" icon={<ClockCircleOutlined />} onClick={handleClock}>
          {record?.clockIn ? '下班打卡' : '上班打卡'}
        </Button>
      </div>
      <div className="metric-grid">
        <Card>
          <Statistic title="员工" value={employee?.name ?? '-'} />
        </Card>
        <Card>
          <Statistic title="上班打卡" value={record?.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN') : '-'} />
        </Card>
        <Card>
          <Statistic title="下班打卡" value={record?.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN') : '-'} />
        </Card>
        <Card>
          <Typography.Text type="secondary">今日状态</Typography.Text>
          <div className="status-metric">{record ? <StatusTag value={record.status} /> : '-'}</div>
        </Card>
      </div>
      <Card title="个人信息">
        <Descriptions column={3}>
          <Descriptions.Item label="工号">{employee?.employeeNo}</Descriptions.Item>
          <Descriptions.Item label="部门">{employee?.department}</Descriptions.Item>
          <Descriptions.Item label="职位">{employee?.position}</Descriptions.Item>
        </Descriptions>
      </Card>
    </Space>
  );
};
