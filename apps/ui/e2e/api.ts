import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';
import { API_URL } from './urls.ts';

const PASSWORD = 'Str0ng-Passw0rd!';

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

  // В будущем, чтобы встреча попала в текущие на главной.
  const startsAt = Date.now() + 24 * 60 * 60 * 1000;
  const created = await request.post(`${API_URL}/meetings`, {
    headers: { authorization: `Bearer ${accessToken}` },
    data: {
      title: 'Планёрка',
      description: 'Итоги недели',
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(startsAt + 60 * 60 * 1000).toISOString(),
    },
  });
  expect(created.status()).toBe(201);
  const meeting = (await created.json()) as { id: string; title: string };

  return { email, password: PASSWORD, meeting };
}
