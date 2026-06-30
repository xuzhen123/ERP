import { hashPassword, validateLogin } from '../services/auth';
import type { User } from '../types';

const users: User[] = [
  { id: 'user-admin', username: 'admin', password: '123456', employeeId: 'emp-admin', roleId: 'role-admin' }
];

describe('validateLogin', () => {
  it('accepts the initial admin account', async () => {
    expect((await validateLogin(users, 'admin', '123456'))?.id).toBe('user-admin');
  });

  it('rejects an invalid password', async () => {
    expect(await validateLogin(users, 'admin', 'bad')).toBeNull();
  });

  it('accepts hashed passwords', async () => {
    const hashedUsers = [{ ...users[0], password: await hashPassword('123456') }];
    expect((await validateLogin(hashedUsers, 'admin', '123456'))?.id).toBe('user-admin');
  });

  it('rejects disabled accounts', async () => {
    const disabledUsers = [{ ...users[0], enabled: false }];
    expect(await validateLogin(disabledUsers, 'admin', '123456')).toBeNull();
  });
});
