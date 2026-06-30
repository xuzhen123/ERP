import * as XLSX from 'xlsx';
import type { Employee } from '../types';

type EmployeeRow = Record<string, unknown>;

const normalize = (value: unknown): string => String(value ?? '').trim();

const getValue = (row: EmployeeRow, keys: string[]): string => {
  for (const key of keys) {
    const value = normalize(row[key]);
    if (value) return value;
  }
  return '';
};

export const parseEmployeesFromWorkbook = (workbook: XLSX.WorkBook): Employee[] => {
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) return [];

  const rows = XLSX.utils.sheet_to_json<EmployeeRow>(firstSheet, { defval: '' });
  const seenEmployeeNos = new Set<string>();

  return rows
    .map((row) => {
      const employeeNo = getValue(row, ['工号', 'employeeNo', '员工编号']);
      const name = getValue(row, ['姓名', 'name']);
      if (!employeeNo || !name || seenEmployeeNos.has(employeeNo)) return null;
      seenEmployeeNos.add(employeeNo);

      return {
        id: `emp-${employeeNo}`,
        employeeNo,
        name,
        department: getValue(row, ['部门', 'department']) || '未分配',
        position: getValue(row, ['职位', 'position']) || '员工',
        phone: getValue(row, ['手机', '手机号', 'phone']),
        status: getValue(row, ['状态', 'status']) === '离职' ? '离职' : '在职',
        hireDate: getValue(row, ['入职日期', 'hireDate']) || new Date().toISOString().slice(0, 10)
      } satisfies Employee;
    })
    .filter((employee): employee is Employee => Boolean(employee));
};

export const parseEmployeesFromArrayBuffer = (buffer: ArrayBuffer): Employee[] => {
  const workbook = XLSX.read(buffer, { type: 'array' });
  return parseEmployeesFromWorkbook(workbook);
};

export const createEmployeeTemplateWorkbook = (): XLSX.WorkBook => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet([
      {
        工号: 'E1004',
        姓名: '赵一',
        部门: '运营部',
        职位: '运营专员',
        手机: '13900001004',
        状态: '在职',
        入职日期: '2026-01-01'
      }
    ]),
    '员工导入模板'
  );
  return workbook;
};
