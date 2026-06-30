import { DatePicker, Select, Space, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { StatusTag } from '../components/StatusTag';
import { db } from '../services/db';
import type { AttendanceRecord, Employee, User } from '../types';

const daysInMonth = (month: string): string[] => {
  const [year, monthIndex] = month.split('-').map(Number);
  const total = new Date(year, monthIndex, 0).getDate();
  return Array.from({ length: total }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`);
};

export const AttendanceCalendarPage = ({
  user,
  accessibleEmployeeIds,
  canViewAll
}: {
  user: User;
  accessibleEmployeeIds?: string[];
  canViewAll: boolean;
}) => {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [employeeId, setEmployeeId] = useState(user.employeeId);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  useEffect(() => {
    const load = async () => {
      const allEmployees = await db.employees.toArray();
      const accessible = new Set(canViewAll ? allEmployees.map((employee) => employee.id) : accessibleEmployeeIds ?? [user.employeeId]);
      setEmployees(allEmployees.filter((employee) => accessible.has(employee.id)));
      setRecords((await db.attendanceRecords.toArray()).filter((record) => accessible.has(record.employeeId) && record.date.startsWith(month)));
    };
    load();
  }, [accessibleEmployeeIds?.join(','), canViewAll, month, user.employeeId]);

  const recordMap = useMemo(() => new Map(records.filter((record) => record.employeeId === employeeId).map((record) => [record.date, record])), [employeeId, records]);

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>考勤日历</Typography.Title>
        <Space>
          <DatePicker picker="month" onChange={(_date, value) => setMonth(Array.isArray(value) ? value[0] : value || month)} />
          <Select className="filter-select" value={employeeId} onChange={setEmployeeId} options={employees.map((employee) => ({ label: employee.name, value: employee.id }))} />
        </Space>
      </div>
      <div className="calendar-grid">
        {daysInMonth(month).map((date) => {
          const record = recordMap.get(date);
          return (
            <div key={date} className="calendar-day">
              <Typography.Text strong>{date.slice(8)}</Typography.Text>
              {record ? <StatusTag value={record.status} /> : <Typography.Text type="secondary">无记录</Typography.Text>}
              <Typography.Text type="secondary">{record?.clockIn ? new Date(record.clockIn).toLocaleTimeString('zh-CN').slice(0, 5) : '-'}</Typography.Text>
              <Typography.Text type="secondary">{record?.clockOut ? new Date(record.clockOut).toLocaleTimeString('zh-CN').slice(0, 5) : '-'}</Typography.Text>
            </div>
          );
        })}
      </div>
    </Space>
  );
};
