import 'server-only';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from './session-cookie';

export const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:3001';

// Совпадает со сроком жизни JWT на backend (expiresIn: '1h').
const TOKEN_MAX_AGE_SECONDS = 60 * 60;

export async function saveToken(token: string) {
  // httpOnly: токен недоступен скриптам на странице.
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TOKEN_MAX_AGE_SECONDS,
  });
}

export async function readToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function clearToken() {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Email из payload JWT. Подпись здесь не проверяется: это делает backend
 * при каждом запросе с этим токеном.
 */
export function emailFromToken(token: string): string | null {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(),
    ) as { email?: unknown } | null;
    return typeof payload?.email === 'string' ? payload.email : null;
  } catch {
    return null;
  }
}
