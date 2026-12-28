import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { login, type LoginState } from './actions';
import { LoginForm } from './login-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ bfcacheId: '1' }),
}));
vi.mock('./actions', () => ({ login: vi.fn() }));

function setup() {
  const user = userEvent.setup();
  render(<LoginForm />);
  return {
    user,
    email: screen.getByLabelText<HTMLInputElement>(/^Email/),
    password: screen.getByPlaceholderText<HTMLInputElement>('Ваш пароль'),
    submit: screen.getByRole('button', { name: 'Войти' }),
  };
}

describe('LoginForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates fields and focuses the first invalid one', async () => {
    const { user, email, password, submit } = setup();

    await user.click(submit);

    expect(screen.getByText('Введите корректный email')).toBeTruthy();
    expect(screen.getByText('Введите пароль')).toBeTruthy();
    expect(document.activeElement).toBe(email);

    await user.type(email, 'a@b.ru');
    await user.click(submit);

    expect(screen.queryByText('Введите корректный email')).toBeNull();
    expect(document.activeElement).toBe(password);

    await user.type(password, 'x');

    expect(screen.queryByText('Введите пароль')).toBeNull();
    expect(login).not.toHaveBeenCalled();
  });

  it('toggles password visibility', async () => {
    const { user, password } = setup();

    await user.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(password.type).toBe('text');

    await user.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(password.type).toBe('password');
  });

  it('submits the data, shows progress and then the error', async () => {
    let finish: (state: LoginState) => void = () => {};
    vi.mocked(login).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { user, email, password, submit } = setup();

    await user.type(email, 'a@b.ru');
    await user.type(password, 'secret');
    await user.click(submit);

    expect(screen.getByText('Входим…')).toBeTruthy();
    const formData = vi.mocked(login).mock.calls[0][1];
    expect(Object.fromEntries(formData)).toEqual({
      email: 'a@b.ru',
      password: 'secret',
    });

    await act(async () => finish({ formError: 'Ошибка входа' }));

    expect(screen.getByRole('alert').textContent).toContain('Ошибка входа');
    expect(password.value).toBe('secret');
  });
});
