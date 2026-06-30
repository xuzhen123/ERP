import { PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Select, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { writeAuditLog } from '../services/audit';
import { db } from '../services/db';
import { isDateText } from '../services/validation';
import type { Employee, EmployeeSchedule, Shift } from '../types';

export const SchedulePage = ({ userId, accessibleEmployeeIds }: { userId: string; accessibleEmployeeIds?: string[] }) => {
  const [schedules, setSchedules] = useState<EmployeeSchedule[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<EmployeeSchedule>();

  const load = async () => {
    const accessible = accessibleEmployeeIds ? new Set(accessibleEmployeeIds) : undefined;
    const allEmployees = await db.employees.toArray();
    setEmployees(accessible ? allEmployees.filter((employee) => accessible.has(employee.id)) : allEmployees);
    setSchedules((await db.employeeSchedules.orderBy('date').reverse().toArray()).filter((schedule) => !accessible || accessible.has(schedule.employeeId)));
    setShifts(await db.shifts.filter((shift) => shift.enabled).toArray());
  };

  useEffect(() => {
    load();
  }, [accessibleEmployeeIds?.join(',')]);

  const employeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);
  const shiftMap = useMemo(() => new Map(shifts.map((shift) => [shift.id, shift])), [shifts]);

  const saveSchedule = async () => {
    const values = await form.validateFields();
    if (!isDateText(values.date)) {
      message.error('排班日期格式应为 YYYY-MM-DD');
      return;
    }
    const schedule: EmployeeSchedule = {
      ...values,
      id: `${values.employeeId}-${values.date}`,
      createdAt: new Date().toISOString()
    };
    await db.employeeSchedules.put(schedule);
    await writeAuditLog(userId, '排班管理', '保存排班', schedule.id, schedule.remark);
    message.success('排班已保存');
    setOpen(false);
    form.resetFields();
    load();
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>排班管理</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>新增排班</Button>
      </div>
      <Table rowKey="id" dataSource={schedules} pagination={{ pageSize: 9 }} columns={[
        { title: '日期', dataIndex: 'date' },
        { title: '员工', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '部门', render: (_, record) => employeeMap.get(record.employeeId)?.department ?? '-' },
        { title: '班次', render: (_, record) => shiftMap.get(record.shiftId)?.name ?? '-' },
        { title: '时间', render: (_, record) => {
          const shift = shiftMap.get(record.shiftId);
          return shift ? `${shift.workStart}-${shift.workEnd}` : '-';
        } },
        { title: '备注', dataIndex: 'remark', render: (value) => value || '-' }
      ]} />
      <Modal title="新增 / 编辑排班" open={open} onOk={saveSchedule} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="employeeId" label="员工" rules={[{ required: true, message: '请选择员工' }]}>
            <Select showSearch options={employees.map((employee) => ({ label: `${employee.name}（${employee.employeeNo}）`, value: employee.id }))} />
          </Form.Item>
          <Form.Item name="date" label="日期" rules={[{ required: true, message: '请输入日期' }]}>
            <Input placeholder="2026-06-30" />
          </Form.Item>
          <Form.Item name="shiftId" label="班次" rules={[{ required: true, message: '请选择班次' }]}>
            <Select options={shifts.map((shift) => ({ label: `${shift.name} ${shift.workStart}-${shift.workEnd}`, value: shift.id }))} />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
