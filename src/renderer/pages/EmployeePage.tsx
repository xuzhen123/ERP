import { PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Select, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { writeAuditLog } from '../services/audit';
import { db } from '../services/db';
import { isDateText, isPhoneText } from '../services/validation';
import type { Department, Employee, Position, Shift } from '../types';

export const EmployeePage = ({
  canEdit = true,
  userId = 'system',
  accessibleEmployeeIds
}: {
  canEdit?: boolean;
  userId?: string;
  accessibleEmployeeIds?: string[];
}) => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [keyword, setKeyword] = useState('');
  const [department, setDepartment] = useState<string>();
  const [editing, setEditing] = useState<Employee | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<Employee>();

  const load = async () => {
    const allEmployees = await db.employees.orderBy('employeeNo').toArray();
    const accessible = accessibleEmployeeIds ? new Set(accessibleEmployeeIds) : undefined;
    setEmployees(accessible ? allEmployees.filter((employee) => accessible.has(employee.id)) : allEmployees);
    setDepartments(await db.departments.filter((item) => item.enabled).toArray());
    setPositions(await db.positions.filter((item) => item.enabled).toArray());
    setShifts(await db.shifts.filter((item) => item.enabled).toArray());
  };

  useEffect(() => {
    load();
  }, [accessibleEmployeeIds?.join(',')]);

  const rows = useMemo(
    () =>
      employees.filter((employee) =>
        (!department || employee.department === department) &&
        [employee.employeeNo, employee.name, employee.department, employee.position].some((value) => value.includes(keyword))
      ),
    [department, employees, keyword]
  );

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const allEmployees = await db.employees.toArray();
    const duplicatedNo = allEmployees.some((employee) => employee.employeeNo === values.employeeNo && employee.id !== editing?.id);
    if (duplicatedNo) {
      message.error('工号已存在');
      return;
    }
    if (!isPhoneText(values.phone)) {
      message.error('手机号格式不正确');
      return;
    }
    if (!isDateText(values.hireDate)) {
      message.error('入职日期格式应为 YYYY-MM-DD');
      return;
    }
    const employee: Employee = {
      ...values,
      departmentId: departments.find((department) => department.name === values.department)?.id,
      positionId: positions.find((position) => position.name === values.position)?.id,
      id: editing?.id ?? `emp-${crypto.randomUUID()}`,
      status: values.status ?? '在职'
    };
    await db.employees.put(employee);
    await writeAuditLog(userId, '员工管理', editing ? '编辑员工' : '新增员工', employee.employeeNo, employee.name);
    message.success(editing ? '员工已更新' : '员工已新增');
    setOpen(false);
    setEditing(null);
    form.resetFields();
    load();
  };

  const openEditor = (employee?: Employee) => {
    setEditing(employee ?? null);
    form.setFieldsValue(employee ?? { status: '在职' });
    setOpen(true);
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>员工管理</Typography.Title>
        <Space>
          {canEdit ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor()}>
              新增员工
            </Button>
          ) : null}
        </Space>
      </div>
      <div className="toolbar">
        <Input.Search allowClear placeholder="搜索工号、姓名、部门、职位" onSearch={setKeyword} onChange={(event) => setKeyword(event.target.value)} />
        <Select allowClear placeholder="部门筛选" className="filter-select" value={department} onChange={setDepartment} options={departments.map((item) => ({ label: item.name, value: item.name }))} />
      </div>
      <Table rowKey="id" dataSource={rows} pagination={{ pageSize: 8 }} columns={[
        { title: '工号', dataIndex: 'employeeNo' },
        { title: '姓名', dataIndex: 'name' },
        { title: '部门', dataIndex: 'department' },
        { title: '职位', dataIndex: 'position' },
        { title: '班次', render: (_, record) => shifts.find((shift) => shift.id === record.shiftId)?.name ?? '-' },
        { title: '手机', dataIndex: 'phone' },
        { title: '状态', dataIndex: 'status' },
        { title: '入职日期', dataIndex: 'hireDate' },
        { title: '操作', render: (_, record) => canEdit ? <Button type="link" onClick={() => openEditor(record)}>编辑</Button> : '-' }
      ]} />
      <Modal title={editing ? '编辑员工' : '新增员工'} open={open} onOk={handleSubmit} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="employeeNo" label="工号" rules={[{ required: true, message: '请输入工号' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="department" label="部门" rules={[{ required: true, message: '请输入部门' }]}>
            <Select showSearch options={departments.map((item) => ({ label: item.name, value: item.name }))} />
          </Form.Item>
          <Form.Item name="position" label="职位" rules={[{ required: true, message: '请输入职位' }]}>
            <Select showSearch options={positions.map((item) => ({ label: item.name, value: item.name }))} />
          </Form.Item>
          <Form.Item name="shiftId" label="班次">
            <Select allowClear options={shifts.map((shift) => ({ label: shift.name, value: shift.id }))} />
          </Form.Item>
          <Form.Item name="phone" label="手机">
            <Input />
          </Form.Item>
          <Form.Item name="hireDate" label="入职日期" rules={[{ required: true, message: '请输入入职日期' }]}>
            <Input placeholder="2026-01-01" />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select options={[{ value: '在职' }, { value: '离职' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
