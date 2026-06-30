import { Space, Table, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { db } from '../services/db';
import type { AuditLog, User } from '../types';

export const AuditLogPage = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    const load = async () => {
      setLogs(await db.auditLogs.orderBy('createdAt').reverse().toArray());
      setUsers(await db.users.toArray());
    };
    load();
  }, []);

  const userMap = new Map(users.map((user) => [user.id, user.username]));

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>审计日志</Typography.Title>
      <Table rowKey="id" dataSource={logs} pagination={{ pageSize: 10 }} columns={[
        { title: '时间', dataIndex: 'createdAt' },
        { title: '用户', render: (_, record) => userMap.get(record.userId) ?? record.userId },
        { title: '模块', dataIndex: 'module' },
        { title: '操作', dataIndex: 'action' },
        { title: '对象', dataIndex: 'target' },
        { title: '详情', dataIndex: 'detail' }
      ]} />
    </Space>
  );
};
