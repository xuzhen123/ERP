import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginPage } from '../pages/LoginPage';
import { db, seedDatabase } from '../services/db';

describe('LoginPage', () => {
  beforeEach(async () => {
    localStorage.clear();
    await db.delete();
    await db.open();
    await seedDatabase();
  });

  it('does not prefill credentials by default', () => {
    render(<LoginPage onLogin={vi.fn()} />);

    expect(screen.getByLabelText('用户名')).toHaveValue('');
    expect(screen.getByLabelText('密码')).toHaveValue('');
  });

  it('logs in with the admin account after typing credentials', async () => {
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} />);

    await userEvent.type(screen.getByLabelText('用户名'), 'admin');
    await userEvent.type(screen.getByLabelText('密码'), '123456');
    await userEvent.click(screen.getByRole('button', { name: /登\s*录/ }));
    await waitFor(() => expect(onLogin).toHaveBeenCalledWith(expect.objectContaining({ username: 'admin' })));
  });

  it('shows an error for invalid credentials', async () => {
    render(<LoginPage onLogin={vi.fn()} />);

    await userEvent.type(screen.getByLabelText('用户名'), 'admin');
    await userEvent.type(screen.getByLabelText('密码'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    expect(await screen.findByText('用户名或密码错误')).toBeInTheDocument();
  });

  it('prefills credentials only after remember option is selected', async () => {
    const { unmount } = render(<LoginPage onLogin={vi.fn()} />);

    await userEvent.type(screen.getByLabelText('用户名'), 'admin');
    await userEvent.type(screen.getByLabelText('密码'), '123456');
    await userEvent.click(screen.getByLabelText('保存用户名和密码'));
    await userEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    await waitFor(() => {
      expect(localStorage.getItem('attendance.rememberedLogin')).toContain('admin');
    });

    unmount();
    render(<LoginPage onLogin={vi.fn()} />);

    expect(screen.getByLabelText('用户名')).toHaveValue('admin');
    expect(screen.getByLabelText('密码')).toHaveValue('123456');
    expect(screen.getByLabelText('保存用户名和密码')).toBeChecked();
  });
});
