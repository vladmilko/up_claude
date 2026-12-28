import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { register, type RegisterState } from './actions';
import { RegisterForm } from './register-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ bfcacheId: '1' }),
}));
vi.mock('./actions', () => ({ register: vi.fn() }));

function setup() {
  const user = userEvent.setup();
  render(<RegisterForm />);
  return {
    user,
    email: screen.getByLabelText<HTMLInputElement>(/^Email/),
    password:
      screen.getByPlaceholderText<HTMLInputElement>('Придумайте пароль'),
    submit: screen.getByRole('button', { name: 'Зарегистрироваться' }),
  };
}

async function submitValid() {
  const form = setup();
  await form.user.type(form.email, 'a@b.ru');
  await form.user.type(form.password, 'password1');
  await form.user.click(form.submit);
  return form;
}

const EMAIL_ERROR = 'Введите корректный email';

describe('RegisterForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates fields and focuses the first invalid one', async () => {
    const { user, email, password, submit } = setup();

    await user.click(submit);

    expect(screen.getByText(EMAIL_ERROR)).toBeTruthy();
    expect(screen.getByText('Минимум 8 символов')).toBeTruthy();
    expect(document.activeElement).toBe(email);

    await user.type(email, 'a@b.ru');
    await user.click(submit);

    expect(document.activeElement).toBe(password);

    await user.type(password, 'password1');

    expect(screen.getByText('Длина пароля подходит')).toBeTruthy();
    expect(register).not.toHaveBeenCalled();
  });

  it('validates a filled field on blur', async () => {
    const { user, email, password } = setup();

    await user.type(email, 'bad');
    await user.tab();
    expect(screen.getByText(EMAIL_ERROR)).toBeTruthy();

    await user.type(password, 'a'.repeat(129));
    await user.click(document.body);
    expect(screen.getByText('Не больше 128 символов')).toBeTruthy();
  });

  it('does not validate an empty field or a move to a button', async () => {
    const { user, email, password } = setup();

    await user.click(email);
    await user.click(password);
    await user.type(password, 'short');
    await user.click(screen.getByRole('button', { name: 'Показать пароль' }));

    expect(screen.queryByText(EMAIL_ERROR)).toBeNull();
    expect(screen.queryByText('Минимум 8 символов')).toBeNull();
    expect(password.type).toBe('text');

    await user.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(password.type).toBe('password');
  });

  it.each(['email', 'password'] as const)(
    'focuses the %s with a server error and hides it on edit',
    async (field) => {
      vi.mocked(register).mockResolvedValue({
        fieldErrors: { [field]: 'Ошибка сервера' },
      });

      const form = await submitValid();

      expect(await screen.findByText('Ошибка сервера')).toBeTruthy();
      expect(document.activeElement).toBe(form[field]);

      await form.user.type(form[field], 'x');
      expect(screen.queryByText('Ошибка сервера')).toBeNull();
    },
  );

  it('shows a form error', async () => {
    vi.mocked(register).mockResolvedValue({ formError: 'Сбой' });

    await submitValid();

    expect(await screen.findByText('Сбой')).toBeTruthy();
  });

  it('shows progress while registering', async () => {
    let finish: (state: RegisterState) => void = () => {};
    vi.mocked(register).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );

    await submitValid();

    expect(screen.getByText('Создаём…')).toBeTruthy();
    // Незавершённый action задержал бы transitions следующих тестов.
    await act(async () => finish({}));
  });

  it('replaces the form with the success message', async () => {
    vi.mocked(register).mockResolvedValue({ registeredEmail: 'a@b.ru' });

    await submitValid();

    const heading = await screen.findByRole('heading', {
      name: 'Аккаунт создан',
    });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByText('a@b.ru')).toBeTruthy();
  });
});
