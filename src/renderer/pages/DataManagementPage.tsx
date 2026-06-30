import { DownloadOutlined, ImportOutlined, SaveOutlined, UploadOutlined } from '@ant-design/icons';
import { Button, Descriptions, Input, Space, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { writeAuditLog } from '../services/audit';
import { createBackupPayload, restoreBackupPayload, validateBackupPayload } from '../services/backup';
import { db } from '../services/db';
import { createEmployeeTemplateWorkbook, parseEmployeesFromArrayBuffer } from '../services/employeeImport';
import { workbookToArrayBuffer } from '../services/exportExcel';
import { decryptBackupPayload, encryptBackupPayload, isEncryptedBackupPayload } from '../services/secureBackup';
import { getSQLiteStatus, restoreFromSQLiteIfAvailable, syncCurrentDataToSQLite } from '../services/sqliteSync';

type SQLiteStatus = Awaited<ReturnType<typeof getSQLiteStatus>>;

export const DataManagementPage = ({ userId }: { userId: string }) => {
  const [sqliteStatus, setSQLiteStatus] = useState<SQLiteStatus>();
  const [backupPassword, setBackupPassword] = useState('');

  const refreshSQLiteStatus = async () => setSQLiteStatus(await getSQLiteStatus());

  useEffect(() => {
    refreshSQLiteStatus();
  }, []);

  const downloadTemplate = async () => {
    const workbook = createEmployeeTemplateWorkbook();
    const buffer = workbookToArrayBuffer(workbook);
    if (window.attendanceAPI) {
      const result = await window.attendanceAPI.saveExcel({ defaultFileName: '员工导入模板.xlsx', buffer });
      if (!result.canceled) message.success(`模板已保存：${result.filePath}`);
    }
  };

  const importEmployees = async () => {
    if (!window.attendanceAPI) {
      message.error('当前环境不支持文件选择');
      return;
    }
    const result = await window.attendanceAPI.openBinaryFile({ title: '选择员工 Excel', extensions: ['xlsx', 'xls'] });
    if (result.canceled) return;

    const imported = parseEmployeesFromArrayBuffer(result.buffer);
    if (imported.length === 0) {
      message.warning('未识别到有效员工数据');
      return;
    }

    const existing = await db.employees.toArray();
    const existingByNo = new Map(existing.map((employee) => [employee.employeeNo, employee]));
    const merged = imported.map((employee) => ({
      ...employee,
      id: existingByNo.get(employee.employeeNo)?.id ?? employee.id
    }));
    await db.employees.bulkPut(merged);
    await writeAuditLog(userId, '数据管理', '导入员工', 'Excel', `导入 ${merged.length} 名员工`);
    message.success(`已导入 ${merged.length} 名员工`);
  };

  const backupData = async () => {
    if (!window.attendanceAPI) {
      message.error('当前环境不支持保存备份');
      return;
    }
    const payload = await createBackupPayload();
    const contentPayload = backupPassword ? await encryptBackupPayload(payload, backupPassword) : payload;
    const result = await window.attendanceAPI.saveJson({
      defaultFileName: `考勤ERP${backupPassword ? '加密' : ''}备份-${new Date().toISOString().slice(0, 10)}.json`,
      content: JSON.stringify(contentPayload, null, 2)
    });
    if (!result.canceled) {
      await writeAuditLog(userId, '数据管理', backupPassword ? '加密备份数据' : '备份数据', result.filePath, '导出 JSON 备份');
      await syncCurrentDataToSQLite();
      refreshSQLiteStatus();
      message.success(`备份已保存：${result.filePath}`);
    }
  };

  const restoreData = async () => {
    if (!window.attendanceAPI) {
      message.error('当前环境不支持读取备份');
      return;
    }
    const result = await window.attendanceAPI.openJson();
    if (result.canceled) return;

    let payload: unknown;
    try {
      payload = JSON.parse(result.content) as unknown;
    } catch {
      message.error('备份文件不是有效 JSON');
      return;
    }
    if (isEncryptedBackupPayload(payload)) {
      if (!backupPassword) {
        message.error('请输入备份密码后再恢复加密备份');
        return;
      }
      try {
        payload = await decryptBackupPayload(payload, backupPassword);
      } catch {
        message.error('备份密码不正确或备份文件已损坏');
        return;
      }
    }
    if (!validateBackupPayload(payload)) {
      message.error('备份文件格式不正确');
      return;
    }
    await restoreBackupPayload(payload);
    await writeAuditLog(userId, '数据管理', '恢复备份', result.filePath, '恢复 JSON 备份');
    await syncCurrentDataToSQLite();
    refreshSQLiteStatus();
    message.success('备份已恢复，请重新登录以刷新权限和会话');
  };

  const syncToSQLite = async () => {
    const status = await syncCurrentDataToSQLite();
    setSQLiteStatus(status);
    if (status.available) {
      await writeAuditLog(userId, '数据管理', '同步 SQLite', status.path, `${status.entityCount} 条实体数据`);
      message.success('已同步到 SQLite');
    } else {
      message.error('当前运行环境不支持 SQLite');
    }
  };

  const restoreFromSQLite = async () => {
    const restored = await restoreFromSQLiteIfAvailable();
    await refreshSQLiteStatus();
    if (restored) {
      await writeAuditLog(userId, '数据管理', '从 SQLite 恢复', sqliteStatus?.path ?? 'SQLite', '恢复本地 SQLite 数据');
      message.success('已从 SQLite 恢复，请重新登录以刷新会话');
      return;
    }
    message.warning('没有可恢复的 SQLite 数据');
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>数据管理</Typography.Title>
      <div className="settings-panel">
        <Typography.Title level={4}>SQLite 本地数据库</Typography.Title>
        <Descriptions column={1} size="small">
          <Descriptions.Item label="状态">{sqliteStatus?.available ? '可用' : '不可用'}</Descriptions.Item>
          <Descriptions.Item label="文件路径">{sqliteStatus?.path || '-'}</Descriptions.Item>
          <Descriptions.Item label="实体数量">{sqliteStatus?.entityCount ?? 0}</Descriptions.Item>
          <Descriptions.Item label="最近同步">{sqliteStatus?.available ? sqliteStatus.updatedAt ?? '-' : '-'}</Descriptions.Item>
        </Descriptions>
        <Space wrap>
          <Button type="primary" onClick={syncToSQLite}>同步到 SQLite</Button>
          <Button onClick={restoreFromSQLite}>从 SQLite 恢复</Button>
          <Button onClick={refreshSQLiteStatus}>刷新状态</Button>
        </Space>
      </div>
      <div className="settings-panel">
        <Space direction="vertical" className="full-width">
          <Typography.Title level={4}>备份安全</Typography.Title>
          <Input.Password
            placeholder="填写后导出加密备份；恢复加密备份时也需填写"
            value={backupPassword}
            onChange={(event) => setBackupPassword(event.target.value)}
          />
        </Space>
      </div>
      <div className="settings-panel">
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={downloadTemplate}>员工模板</Button>
          <Button type="primary" icon={<ImportOutlined />} onClick={importEmployees}>导入员工</Button>
          <Button icon={<SaveOutlined />} onClick={backupData}>备份数据</Button>
          <Button danger icon={<UploadOutlined />} onClick={restoreData}>恢复备份</Button>
        </Space>
      </div>
    </Space>
  );
};
