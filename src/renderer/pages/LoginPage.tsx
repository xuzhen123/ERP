import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { useState } from 'react';
import { db } from '../services/db';
import { validateLogin } from '../services/auth';
import type { User } from '../types';

interface LoginPageProps {
  onLogin: (user: User) => void;
}

export const LoginPage = ({ onLogin }: LoginPageProps) => {
  const [error, setError] = useState('');

  const handleFinish = async (values: { username: string; password: string }) => {
    const users = await db.users.toArray();
    const user = await validateLogin(users, values.username, values.password);
    if (!user) {
      setError('用户名或密码错误');
      return;
    }

    await db.sessions.put({ id: 'current', userId: user.id, loginAt: new Date().toISOString() });
    onLogin(user);
  };

  return (
    <main className="login-screen">
      <section className="login-visual">
        <div className="brand-mark">勤</div>
        <Typography.Title level={1}>考勤ERP</Typography.Title>
        <Typography.Text>员工考勤、流程审批、统计报表一体化管理</Typography.Text>
      </section>
      <Card className="login-card">
        <Typography.Title level={3}>管理员登录</Typography.Title>
        <Typography.Paragraph type="secondary" className="login-hint">
          示例账号：admin / 123456，员工：chen / 123456，li / 123456
        </Typography.Paragraph>
        {error ? <Alert showIcon type="error" message={error} className="form-alert" /> : null}
        <Form layout="vertical" initialValues={{ username: 'admin', password: '123456' }} onFinish={handleFinish}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input prefix={<UserOutlined />} placeholder="admin" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="123456" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            登录
          </Button>
        </Form>
      </Card>
    </main>
  );
};
