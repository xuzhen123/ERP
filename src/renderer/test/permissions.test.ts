import { db, seedDatabase } from '../services/db';
import { allPermissionKeys, hasPermission } from '../services/permissions';

describe('permissions', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('initializes admin with all permissions', async () => {
    const adminRole = await db.roles.get('role-admin');
    expect(adminRole?.permissions).toEqual(expect.arrayContaining(allPermissionKeys));
    expect(hasPermission(adminRole?.permissions ?? [], 'data:manage')).toBe(true);
  });

  it('initializes employee accounts with employee role', async () => {
    const employeeRole = await db.roles.get('role-employee');
    const chen = await db.users.get('user-chen');
    expect(employeeRole?.permissions).toEqual(expect.arrayContaining(['attendance:clock', 'attendance:view', 'leave:manage', 'statistics:view']));
    expect(chen).toMatchObject({ username: 'chen', employeeId: 'emp-chen', roleId: 'role-employee' });
  });
});
