import { expect, test, type Route } from '@playwright/test';
import { expectAccessible } from './a11y';
import { createUserWithMeeting } from './api';
import {
  openMeeting,
  recordVideo,
  replaceRecording,
  silentWav,
  storage,
} from './recording';

test('вход и регистрация доступны', async ({ page, request }) => {
  const { email, password } = await createUserWithMeeting(request);

  await page.goto('/login');
  await expectAccessible(page, 'вход');
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expectAccessible(page, 'вход с ошибками полей');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(`${password}-неверный`);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expectAccessible(page, 'вход с неверным паролем');

  await page.goto('/register');
  await expectAccessible(page, 'регистрация');
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expectAccessible(page, 'регистрация с ошибками полей');
  // Префикс прогона должен остаться в начале: по нему удаляются данные.
  await page
    .getByLabel('Email', { exact: true })
    .fill(email.replace('@', '-new@'));
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await expect(
    page.getByRole('heading', { name: 'Аккаунт создан' }),
  ).toBeVisible();
  await expectAccessible(page, 'аккаунт создан');

  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page.getByRole('heading', { name: 'Текущие' })).toBeVisible();
  await expectAccessible(page, 'главная без встреч');
  await page.goto('/meetings/past');
  await expect(
    page.getByRole('heading', { name: 'Прошедшие встречи' }),
  ).toBeVisible();
  await expectAccessible(page, 'прошедших встреч нет');
});

test('страницы встреч и загрузка записи доступны', async ({
  page,
  request,
}) => {
  const user = await createUserWithMeeting(request);
  await openMeeting(page, user);
  const input = page.getByLabel('Файл записи');
  const wav = { name: 'Планёрка.wav', mimeType: 'audio/wav' };
  await expect(input).toBeVisible();
  await expectAccessible(page, 'встреча без записи');

  await input.setInputFiles({
    name: 'Повестка.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });
  await expect(
    page.getByRole('alert').filter({ hasText: 'формат' }),
  ).toBeVisible();
  await expectAccessible(page, 'неподходящий файл');

  // Передача замирает, затем обрывается.
  await page.route(storage, () => {});
  await input.setInputFiles({ ...wav, buffer: silentWav() });
  await expect(page.getByRole('button', { name: 'Отменить' })).toBeVisible();
  await expectAccessible(page, 'идёт загрузка');
  await page.getByRole('button', { name: 'Отменить' }).click();
  await page.unroute(storage);
  await page.route(storage, (route) => route.abort());
  await input.setInputFiles({ ...wav, buffer: silentWav() });
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible();
  await expectAccessible(page, 'ошибка загрузки');
  await page.unroute(storage);

  // Файл передан, а подтверждение (Server Action) не отвечает.
  const action = (url: URL) => url.pathname === `/meetings/${user.meeting.id}`;
  let confirmation: Route | undefined;
  await page.route(storage, async (route) => {
    await page.route(action, (sent) => {
      if (sent.request().method() !== 'POST') return sent.fallback();
      confirmation = sent;
    });
    await route.continue();
  });
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByRole('status')).toContainText('Проверяем файл');
  await expectAccessible(page, 'проверка файла');
  await page.unroute(storage);
  // Задержанное подтверждение уходит дальше: запись сохраняется.
  const confirmed = page.waitForResponse(
    (response) => response.request() === confirmation!.request(),
  );
  await confirmation!.continue();
  await (await confirmed).finished();
  await page.unroute(action);
  await page.reload();

  await expect(page.getByRole('link', { name: 'Скачать' })).toBeVisible();
  await expect(page.getByLabel('Плеер записи')).toBeVisible();
  await expectAccessible(page, 'встреча с записью');

  await page.getByRole('button', { name: 'Удалить запись' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await expectAccessible(page, 'подтверждение удаления');
  // У сплошной кнопки под курсором другой фон.
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).hover();
  await expectAccessible(page, 'кнопка удаления под курсором');
  // Server Action задерживается, затем обрывается: запись остаётся.
  let abortDeletion = () => {};
  await page.route(action, async (sent) => {
    if (sent.request().method() !== 'POST') return sent.fallback();
    await new Promise<void>((resolve) => (abortDeletion = resolve));
    await sent.abort();
  });
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(dialog.getByRole('button', { name: /Удаляем/ })).toBeVisible();
  await expectAccessible(page, 'идёт удаление');
  abortDeletion();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expectAccessible(page, 'ошибка удаления');
  await page.unroute(action);
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Удалить запись' }).click();
  await replaceRecording(page, user.meeting.id, 'Новая.wav');
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Запись заменили' }),
  ).toBeVisible();
  await expectAccessible(page, 'запись заменили');

  await user.createMeeting('Идущая встреча', -10 * 60 * 1000);
  await user.createMeeting('Прошедшая встреча', -24 * 60 * 60 * 1000);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Последние прошедшие' }),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Идёт сейчас' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: user.meeting.title }),
  ).toBeVisible();
  await expectAccessible(page, 'главная со встречей');

  await page.goto('/meetings/past');
  await expect(
    page.getByRole('link', { name: 'Прошедшая встреча' }),
  ).toBeVisible();
  await expectAccessible(page, 'все прошедшие встречи');

  await page.goto('/meetings/new');
  await expect(page.getByLabel('Название')).toBeVisible();
  await expectAccessible(page, 'новая встреча');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Создать встречу' }).click();
  await expect(page.getByLabel('Название')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expectAccessible(page, 'новая встреча с ошибками');

  await page.goto('/meetings/00000000-0000-0000-0000-000000000000');
  await expect(
    page.getByRole('heading', { name: 'Встреча не найдена' }),
  ).toBeVisible();
  await expectAccessible(page, 'встреча не найдена');

  await openMeeting(page, await createUserWithMeeting(request));
  await input.setInputFiles({
    name: 'Сломанная.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('это не звук'),
  });
  await expect(
    page.getByRole('alert').filter({ hasText: 'не может проиграть' }),
  ).toBeVisible();
  await expectAccessible(page, 'запись не проигрывается');

  await openMeeting(page, await createUserWithMeeting(request));
  await input.setInputFiles({
    name: 'Планёрка.webm',
    mimeType: 'video/webm',
    buffer: await recordVideo(page),
  });
  await expect(page.getByLabel('Плеер записи')).toBeVisible();
  await expectAccessible(page, 'запись с видео');
});
