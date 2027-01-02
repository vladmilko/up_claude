import 'server-only';
import { BACKEND_URL } from './session';

/** Запрос к backend от имени пользователя. `null` — backend недоступен. */
export async function requestBackend(
  path: string,
  token: string,
  { method, body }: { method?: 'POST' | 'DELETE'; body?: unknown } = {},
): Promise<Response | null> {
  try {
    return await fetch(`${BACKEND_URL}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return null;
  }
}
