import { expect, test } from '@playwright/test';
import { createUserWithMeeting } from './api';
import { openMeeting } from './recording';

// Пояс, далёкий от UTC: иначе сдвиг времени остался бы незамеченным.
test.use({ timezoneId: 'Asia/Tokyo' });

test('создаёт встречу через форму и показывает то же время', async ({
  page,
  request,
}) => {
  await openMeeting(page, await createUserWithMeeting(request));
  await page.getByRole('link', { name: 'На главную' }).click();
  await page.getByRole('link', { name: 'Создать встречу' }).click();

  await page.getByLabel('Название').fill('Ретро');
  await page.getByLabel('Начало').fill('2031-03-05T10:00');
  await page.getByLabel('Окончание').fill('2031-03-05T09:00');
  await page.getByRole('button', { name: 'Создать встречу' }).click();
  await expect(page.getByLabel('Окончание')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await page.getByLabel('Окончание').fill('2031-03-05T11:30');
  await page.getByRole('button', { name: 'Создать встречу' }).click();

  await expect(page.getByRole('heading', { name: 'Ретро' })).toBeVisible();
  await expect(page).toHaveURL(/\/meetings\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('article')).toContainText(
    /5 марта 2031 г\..*10:00.11:30/,
  );

  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page.getByRole('link', { name: 'Ретро' })).toBeVisible();
  // Форма после создания снова пуста.
  await page.getByRole('link', { name: 'Создать встречу' }).click();
  await expect(page.getByLabel('Название')).toHaveValue('');
});

test('показывает все прошедшие встречи на отдельной странице', async ({
  page,
  request,
}) => {
  const user = await createUserWithMeeting(request);
  const DAY_MS = 24 * 60 * 60 * 1000;
  for (const day of [1, 2, 3, 4]) {
    await user.createMeeting(`Прошедшая ${day}`, -day * DAY_MS);
  }
  await openMeeting(page, user);
  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page.getByRole('link', { name: 'Прошедшая 4' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Все прошедшие встречи' }).click();
  await page.getByRole('link', { name: 'Прошедшая 4' }).click();

  await expect(
    page.getByRole('heading', { name: 'Прошедшая 4' }),
  ).toBeVisible();
});
