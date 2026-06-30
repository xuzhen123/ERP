import { db, getAttendanceRuleForEmployee, seedDatabase } from '../services/db';

describe('employee shift assignment', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('overrides default attendance rule with employee shift', async () => {
    await db.shifts.put({
      id: 'shift-night',
      name: '晚班',
      workStart: '13:00',
      workEnd: '22:00',
      lunchStart: '18:00',
      lunchEnd: '19:00',
      flexibleMinutes: 15,
      enabled: true
    });
    const employee = await db.employees.get('emp-li');
    await db.employees.put({ ...employee!, shiftId: 'shift-night' });

    await expect(getAttendanceRuleForEmployee('emp-li')).resolves.toMatchObject({
      workStart: '13:00',
      workEnd: '22:00',
      flexibleMinutes: 15
    });
  });
});
