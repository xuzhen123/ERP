import * as XLSX from 'xlsx';
import type { AttendanceRecord, AttendanceRule, Employee, LeaveOvertimeRequest, ReportTemplate } from '../types';
import { buildMonthlyAttendanceRows } from './monthlyReport';
import { filterRecordsForReport, joinEmployee, summarizeAttendance } from './reports';

export type ReportType = '日报' | '月报' | '个人明细' | '异常记录' | '月度汇总';

export const createReportWorkbook = (
  type: ReportType,
  records: AttendanceRecord[],
  employees: Employee[],
  dateText: string,
  employeeId?: string,
  requests: LeaveOvertimeRequest[] = [],
  rule?: AttendanceRule,
  template?: ReportTemplate
): XLSX.WorkBook => {
  const appendCover = (workbook: XLSX.WorkBook) => {
    if (!template) return;
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet([
        {
          公司: template.companyName,
          报表编号: `${template.reportNoPrefix}-${dateText}`,
          报表类型: type,
          统计日期: dateText,
          制表: template.preparedBy,
          说明: template.footerNote
        }
      ]),
      '报表信息'
    );
  };

  if (type === '月度汇总') {
    const workbook = XLSX.utils.book_new();
    appendCover(workbook);
    const rows = rule ? buildMonthlyAttendanceRows(employees, records, requests, rule, dateText.slice(0, 7)).map((row) => ({
      工号: row.employeeNo,
      姓名: row.name,
      部门: row.department,
      应出勤天数: row.expectedWorkdays,
      实出勤天数: row.actualWorkdays,
      迟到次数: row.late,
      早退次数: row.earlyLeave,
      缺卡次数: row.missing,
      请假小时: row.leaveHours,
      加班小时: row.overtimeHours,
      异常次数: row.abnormal
    })) : [];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), '月度汇总');
    return workbook;
  }

  const filtered = filterRecordsForReport(records, type, dateText, employeeId);
  const rows = joinEmployee(filtered, employees);
  const summary = summarizeAttendance(filtered);
  const workbook = XLSX.utils.book_new();

  appendCover(workbook);
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), type);
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet([
      {
        记录数: summary.total,
        正常: summary.normal,
        迟到: summary.late,
        早退: summary.earlyLeave,
        缺卡: summary.missing,
        异常: summary.abnormal
      }
    ]),
    '汇总'
  );

  return workbook;
};

export const workbookToArrayBuffer = (workbook: XLSX.WorkBook): ArrayBuffer =>
  XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
