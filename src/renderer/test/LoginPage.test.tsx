import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginPage } from '../pages/LoginPage';
import { db, seedDatabase } from '../services/db';

describe('LoginPage', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('logs in with the default admin account', async () => {
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} />);

    await userEvent.click(screen.getByRole('button', { name: /登\s*录/ }));
    await waitFor(() => expect(onLogin).toHaveBeenCalledWith(expect.objectContaining({ username: 'admin' })));
  });

  it('shows an error for invalid credentials', async () => {
    render(<LoginPage onLogin={vi.fn()} />);

    await userEvent.clear(screen.getByLabelText('密码'));
    await userEvent.type(screen.getByLabelText('密码'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    expect(await screen.findByText('用户名或密码错误')).toBeInTheDocument();
  });
});
