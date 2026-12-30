import { expect, test } from '@playwright/test';
import { createUserWithMeeting } from './api';

test('после входа открывает встречу из списка и возвращается', async ({
  page,
  request,
}) => {
  const { email, password, meeting } = await createUserWithMeeting(request);

  await page.goto(`/meetings/${meeting.id}`);
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();

  await page.getByRole('link', { name: meeting.title }).click();

  await expect(page).toHaveURL(`/meetings/${meeting.id}`);
  await expect(
    page.getByRole('heading', { name: meeting.title }),
  ).toBeVisible();
  await expect(page.getByRole('article')).toContainText('Итоги недели');

  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page).toHaveURL('/');
});
