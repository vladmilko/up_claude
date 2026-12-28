'use server';

import { redirect } from 'next/navigation';
import { BACKEND_URL, saveToken } from '@/lib/session';

export interface LoginState {
  formError?: string;
}

const UNAVAILABLE: LoginState = {
  formError: 'Сервис временно недоступен. Попробуйте ещё раз.',
};

// Не уточняем, что именно неверно: это выдало бы зарегистрированные адреса.
const INVALID: LoginState = { formError: 'Неверный email или пароль' };

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(formData.get('password') ?? '');

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return UNAVAILABLE;
  }

  // 400: формат не прошёл валидацию backend, такого аккаунта быть не может.
  if (response.status === 401 || response.status === 400) {
    return INVALID;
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
  redirect('/');
}
