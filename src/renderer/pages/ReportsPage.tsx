import { DownloadOutlined, PrinterOutlined } from '@ant-design/icons';
import { Button, DatePicker, Select, Space, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { db, getDefaultRule } from '../services/db';
import { createReportWorkbook, type ReportType, workbookToArrayBuffer } from '../services/exportExcel';
import type { AttendanceRecord, AttendanceRule, Employee, LeaveOvertimeRequest, ReportTemplate } from '../types';

export const ReportsPage = ({
  accessibleEmployeeIds,
  canViewAll = true
}: {
  accessibleEmployeeIds?: string[];
  canViewAll?: boolean;
}) => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [requests, setRequests] = useState<LeaveOvertimeRequest[]>([]);
  const [rule, setRule] = useState<AttendanceRule>();
  const [template, setTemplate] = useState<ReportTemplate>();
  const [type, setType] = useState<ReportType>('日报');
  const [date, setDate] = useState('');
  const [employeeId, setEmployeeId] = useState<string>();

  useEffect(() => {
    const load = async () => {
      const allEmployees = await db.employees.toArray();
      const accessible = new Set(canViewAll ? allEmployees.map((employee) => employee.id) : accessibleEmployeeIds ?? []);
      setEmployees(allEmployees.filter((employee) => accessible.has(employee.id)));
      setRecords((await db.attendanceRecords.toArray()).filter((record) => accessible.has(record.employeeId)));
      setRequests((await db.leaveOvertimeRequests.toArray()).filter((request) => accessible.has(request.employeeId)));
      setRule(await getDefaultRule());
      setTemplate(await db.reportTemplates.get('default'));
    };
    load();
  }, [accessibleEmployeeIds?.join(','), canViewAll]);

  const handleExport = async () => {
    if (!date) {
      message.warning('请选择统计日期');
      return;
    }
    if (type === '个人明细' && !employeeId) {
      message.warning('请选择员工');
      return;
    }
    const workbook = createReportWorkbook(type, records, employees, date, employeeId, requests, rule, template);
    const buffer = workbookToArrayBuffer(workbook);
    const defaultFileName = `${type}-${date}.xlsx`;

    if (window.attendanceAPI) {
      const result = await window.attendanceAPI.saveExcel({ defaultFileName, buffer });
      if (!result.canceled) message.success(`已导出：${result.filePath}`);
      return;
    }

    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = defaultFileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (!date) {
      message.warning('请选择统计日期');
      return;
    }
    window.print();
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>报表导出</Typography.Title>
      <div className="settings-panel">
        <Space direction="vertical" size={16} className="full-width">
          <div className="report-cover">
            <Typography.Title level={4}>{template?.companyName ?? '考勤ERP报表'}</Typography.Title>
            <Typography.Text type="secondary">编号：{template?.reportNoPrefix ?? 'ATT'}-{date || 'YYYY-MM-DD'} / 制表：{template?.preparedBy || '-'}</Typography.Text>
          </div>
          <label className="field-label">报表类型</label>
          <Select value={type} onChange={setType} options={['日报', '月报', '个人明细', '异常记录', '月度汇总'].map((value) => ({ value }))} />
          <label className="field-label">统计日期</label>
          <DatePicker className="full-width" onChange={(_value, value) => setDate(Array.isArray(value) ? value[0] : value)} />
          {type === '个人明细' ? (
            <>
              <label className="field-label">员工</label>
              <Select value={employeeId} onChange={setEmployeeId} options={employees.map((employee) => ({ label: `${employee.name}（${employee.employeeNo}）`, value: employee.id }))} />
            </>
          ) : null}
          <Button type="primary" icon={<DownloadOutlined />} onClick={handleExport}>
            导出 Excel
          </Button>
          <Button icon={<PrinterOutlined />} onClick={handlePrint}>
            打印 / 另存 PDF
          </Button>
        </Space>
      </div>
    </Space>
  );
};
