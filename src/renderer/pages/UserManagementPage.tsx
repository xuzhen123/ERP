import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Select, Space, Switch, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { writeAuditLog } from '../services/audit';
import { hashPassword } from '../services/auth';
import { db } from '../services/db';
import type { Employee, Role, User } from '../types';

type UserFormValues = {
  id?: string;
  username: string;
  employeeId: string;
  roleId: string;
  enabled?: boolean;
  password?: string;
};

export const UserManagementPage = ({ userId }: { userId: string }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form] = Form.useForm<UserFormValues>();

  const load = async () => {
    setUsers(await db.users.toArray());
    setEmployees(await db.employees.toArray());
    setRoles(await db.roles.toArray());
  };

  useEffect(() => {
    load();
  }, []);

  const employeeMap = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);
  const roleMap = useMemo(() => new Map(roles.map((role) => [role.id, role])), [roles]);

  const openEditor = (user?: User) => {
    setEditing(user ?? null);
    form.setFieldsValue(
      user
        ? { ...user, enabled: user.enabled ?? true, password: undefined }
        : { enabled: true, roleId: 'role-employee', password: '123456' }
    );
    setOpen(true);
  };

  const saveUser = async () => {
    const values = await form.validateFields();
    const existingUsers = await db.users.toArray();
    if (existingUsers.some((user) => user.username === values.username.trim() && user.id !== editing?.id)) {
      message.error('用户名已存在');
      return;
    }
    if (existingUsers.some((user) => user.employeeId === values.employeeId && user.id !== editing?.id)) {
      message.error('该员工已经绑定账号');
      return;
    }
    const password = values.password
      ? await hashPassword(values.password)
      : editing?.password ?? (await hashPassword('123456'));
    const next: User = {
      id: values.id || editing?.id || `user-${crypto.randomUUID()}`,
      username: values.username.trim(),
      password,
      employeeId: values.employeeId,
      roleId: values.roleId,
      enabled: values.enabled ?? true,
      mustChangePassword: Boolean(values.password) || editing?.mustChangePassword
    };
    await db.users.put(next);
    await writeAuditLog(userId, '账号管理', editing ? '编辑账号' : '新增账号', next.username, roleMap.get(next.roleId)?.name ?? next.roleId);
    message.success(editing ? '账号已更新' : '账号已创建');
    setOpen(false);
    form.resetFields();
    load();
  };

  const resetPassword = async (user: User) => {
    await db.users.put({ ...user, password: await hashPassword('123456'), mustChangePassword: true });
    await writeAuditLog(userId, '账号管理', '重置密码', user.username, '重置为 123456');
    message.success('密码已重置为 123456');
    load();
  };

  const toggleEnabled = async (user: User) => {
    const enabled = !(user.enabled ?? true);
    await db.users.put({ ...user, enabled });
    await writeAuditLog(userId, '账号管理', enabled ? '启用账号' : '停用账号', user.username);
    load();
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>账号管理</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor()}>
          新增账号
        </Button>
      </div>
      <Table rowKey="id" dataSource={users} pagination={{ pageSize: 8 }} columns={[
        { title: '用户名', dataIndex: 'username' },
        { title: '员工', render: (_, record) => employeeMap.get(record.employeeId)?.name ?? '-' },
        { title: '角色', render: (_, record) => roleMap.get(record.roleId)?.name ?? '-' },
        { title: '状态', render: (_, record) => (record.enabled ?? true) ? '启用' : '停用' },
        { title: '需改密码', render: (_, record) => record.mustChangePassword ? '是' : '否' },
        {
          title: '操作',
          render: (_, record) => (
            <Space>
              <Button type="link" onClick={() => openEditor(record)}>编辑</Button>
              <Button icon={<ReloadOutlined />} onClick={() => resetPassword(record)}>重置密码</Button>
              <Button danger={(record.enabled ?? true)} onClick={() => toggleEnabled(record)}>
                {(record.enabled ?? true) ? '停用' : '启用'}
              </Button>
            </Space>
          )
        }
      ]} />
      <Modal title={editing ? '编辑账号' : '新增账号'} open={open} onOk={saveUser} onCancel={() => setOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="id" hidden><Input /></Form.Item>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="employeeId" label="绑定员工" rules={[{ required: true, message: '请选择员工' }]}>
            <Select showSearch options={employees.map((employee) => ({ label: `${employee.name}（${employee.employeeNo}）`, value: employee.id }))} />
          </Form.Item>
          <Form.Item name="roleId" label="角色" rules={[{ required: true, message: '请选择角色' }]}>
            <Select options={roles.map((role) => ({ label: role.name, value: role.id }))} />
          </Form.Item>
          <Form.Item name="password" label={editing ? '新密码' : '初始密码'}>
            <Input.Password placeholder={editing ? '留空则不修改' : '默认 123456'} />
          </Form.Item>
          <Form.Item name="enabled" label="启用账号" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
