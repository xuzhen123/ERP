import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Descriptions, Space, Table, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { collectDiagnostics, type DiagnosticsSnapshot } from '../services/diagnostics';

export const DiagnosticsPage = () => {
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot>();
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      setSnapshot(await collectDiagnostics());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const exportDiagnostics = async () => {
    if (!snapshot) return;
    if (!window.attendanceAPI?.saveJson) {
      message.error('当前环境不支持保存诊断文件');
      return;
    }
    const result = await window.attendanceAPI.saveJson({
      defaultFileName: `考勤ERP诊断-${new Date().toISOString().slice(0, 10)}.json`,
      content: JSON.stringify(snapshot, null, 2)
    });
    if (!result.canceled) message.success(`诊断文件已保存：${result.filePath}`);
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <div className="page-heading">
        <Typography.Title level={2}>系统诊断</Typography.Title>
        <Space wrap>
          <Button icon={<ReloadOutlined />} loading={loading} onClick={refresh}>刷新</Button>
          <Button type="primary" icon={<DownloadOutlined />} disabled={!snapshot} onClick={exportDiagnostics}>导出诊断</Button>
        </Space>
      </div>

      {snapshot?.sqlite.available === false && (
        <Alert
          type="warning"
          showIcon
          message="SQLite 持久化当前不可用"
          description="系统仍可使用 IndexedDB 运行；正式交付前建议在目标机器上执行发布自检并确认 SQLite 状态。"
        />
      )}

      <div className="diagnostics-grid">
        <div className="settings-panel diagnostics-panel">
          <Typography.Title level={4}>应用环境</Typography.Title>
          <Descriptions column={1} size="small">
            <Descriptions.Item label="应用">{snapshot?.app.name ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="版本">{snapshot?.app.version ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="平台">{snapshot?.app.platform ? `${snapshot.app.platform} / ${snapshot.app.arch}` : '-'}</Descriptions.Item>
            <Descriptions.Item label="用户数据目录">{snapshot?.app.userDataPath ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="生成时间">{snapshot?.generatedAt ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="语言">{snapshot?.runtime.language ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="网络">{snapshot?.runtime.online ? '在线' : '离线'}</Descriptions.Item>
          </Descriptions>
        </div>

        <div className="settings-panel diagnostics-panel">
          <Typography.Title level={4}>SQLite</Typography.Title>
          <Descriptions column={1} size="small">
            <Descriptions.Item label="状态">{snapshot?.sqlite.available ? '可用' : '不可用'}</Descriptions.Item>
            <Descriptions.Item label="路径">{snapshot?.sqlite.path || '-'}</Descriptions.Item>
            <Descriptions.Item label="已有数据">{snapshot?.sqlite.hasData ? '是' : '否'}</Descriptions.Item>
            <Descriptions.Item label="实体数量">{snapshot?.sqlite.entityCount ?? 0}</Descriptions.Item>
            <Descriptions.Item label="最近同步">{snapshot?.sqlite.available ? snapshot.sqlite.updatedAt ?? '-' : '-'}</Descriptions.Item>
          </Descriptions>
        </div>
      </div>

      <Table
        rowKey="key"
        loading={loading}
        dataSource={snapshot?.entityCounts ?? []}
        pagination={false}
        columns={[
          { title: '数据表', dataIndex: 'label' },
          { title: '技术键', dataIndex: 'key' },
          { title: '记录数', dataIndex: 'count' }
        ]}
      />

      <Table
        rowKey="id"
        dataSource={snapshot?.latestAuditLogs ?? []}
        pagination={{ pageSize: 5 }}
        columns={[
          { title: '时间', dataIndex: 'createdAt' },
          { title: '用户', dataIndex: 'userId' },
          { title: '模块', dataIndex: 'module' },
          { title: '操作', dataIndex: 'action' },
          { title: '详情', dataIndex: 'detail' }
        ]}
      />
    </Space>
  );
};
