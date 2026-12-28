'use server';

import { BACKEND_URL, saveToken } from '@/lib/session';

export interface RegisterState {
  /** Email созданного аккаунта: признак успешной регистрации. */
  registeredEmail?: string;
  fieldErrors?: { email?: string; password?: string };
  formError?: string;
}

const UNAVAILABLE: RegisterState = {
  formError: 'Сервис временно недоступен. Попробуйте ещё раз.',
};

export async function register(
  _previous: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(formData.get('password') ?? '');

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return UNAVAILABLE;
  }

  if (response.status === 409) {
    return { fieldErrors: { email: 'Этот email уже зарегистрирован' } };
  }
  if (response.status === 400) {
    return toValidationState(await response.json().catch(() => null));
  }
  if (!response.ok) {
    return UNAVAILABLE;
  }

  const body = (await response.json().catch(() => null)) as {
    accessToken?: unknown;
  } | null;
  if (typeof body?.accessToken !== 'string') {
    return UNAVAILABLE;
  }

  await saveToken(body.accessToken);

  return { registeredEmail: email };
}

// Backend отдаёт ошибки валидации строками вида "email: Invalid email address".
function toValidationState(body: unknown): RegisterState {
  const messages = (body as { message?: unknown } | null)?.message;
  const failed = (field: string) =>
    Array.isArray(messages) &&
    messages.some((message) => String(message).startsWith(`${field}:`));

  const fieldErrors = {
    ...(failed('email') && { email: 'Введите корректный email' }),
    ...(failed('password') && { password: 'Пароль: от 8 до 128 символов' }),
  };

  return Object.keys(fieldErrors).length > 0
    ? { fieldErrors }
    : { formError: 'Проверьте email и пароль.' };
}
