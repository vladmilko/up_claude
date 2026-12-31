import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';
import { API_URL } from './urls.ts';

const PASSWORD = 'Str0ng-Passw0rd!';
const HOUR_MS = 60 * 60 * 1000;

/**
 * Готовит пользователя и его встречу через API: формы создания в `ui` нет.
 * Префикс email нужен, чтобы после прогона удалить данные.
 */
export async function createUserWithMeeting(request: APIRequestContext) {
  const email = `${process.env.E2E_EMAIL_PREFIX}${randomUUID()}@example.com`;
  const registered = await request.post(`${API_URL}/auth/register`, {
    data: { email, password: PASSWORD },
  });
  expect(registered.status()).toBe(201);
  const { accessToken } = (await registered.json()) as { accessToken: string };

  /** `startsInMs` — начало относительно сейчас; встреча длится час. */
  async function createMeeting(title: string, startsInMs: number) {
    const startsAt = Date.now() + startsInMs;
    const created = await request.post(`${API_URL}/meetings`, {
      headers: { authorization: `Bearer ${accessToken}` },
      data: {
        title,
        description: 'Итоги недели',
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(startsAt + HOUR_MS).toISOString(),
      },
    });
    expect(created.status()).toBe(201);
    return (await created.json()) as { id: string; title: string };
  }

  // В будущем, чтобы встреча попала в текущие на главной.
  const meeting = await createMeeting('Планёрка', 24 * HOUR_MS);

  return { email, password: PASSWORD, meeting, createMeeting };
}
