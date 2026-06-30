import * as XLSX from 'xlsx';
import { parseEmployeesFromWorkbook } from '../services/employeeImport';

describe('employee import', () => {
  it('parses valid employee rows and skips duplicates', () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet([
        { 工号: 'E2001', 姓名: '周宁', 部门: '销售部', 职位: '销售', 手机: '13900002001', 状态: '在职', 入职日期: '2026-02-01' },
        { 工号: 'E2001', 姓名: '重复员工' },
        { 工号: '', 姓名: '无工号' }
      ]),
      '员工'
    );

    expect(parseEmployeesFromWorkbook(workbook)).toEqual([
      {
        id: 'emp-E2001',
        employeeNo: 'E2001',
        name: '周宁',
        department: '销售部',
        position: '销售',
        phone: '13900002001',
        status: '在职',
        hireDate: '2026-02-01'
      }
    ]);
  });
});
