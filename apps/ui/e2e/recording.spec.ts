import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createUserWithMeeting } from './api';
import {
  openMeeting,
  recordVideo,
  replaceRecording,
  silentWav,
  storage,
} from './recording';

test('загружает запись встречи напрямую в хранилище', async ({
  page,
  request,
}) => {
  await openMeeting(page, await createUserWithMeeting(request));

  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Планёрка.wav',
    mimeType: 'audio/wav',
    buffer: silentWav(),
  });

  const section = page.getByRole('region', { name: 'Запись встречи' });
  await expect(section.getByText('Планёрка.wav')).toBeVisible();
  await expect(section.getByText(/загружена/)).toContainText('1 КБ');
  await expect(page.getByLabel('Файл записи')).toHaveCount(0);

  // Запись сохранена, а не только показана.
  await page.reload();
  await expect(section.getByText('Планёрка.wav')).toBeVisible();
});

test('проигрывает запись с перемоткой и скачивает под исходным именем', async ({
  page,
  request,
}) => {
  await openMeeting(page, await createUserWithMeeting(request));
  const wav = silentWav(80_000);
  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Планёрка (итоги).wav',
    mimeType: 'audio/wav',
    buffer: wav,
  });

  const player = page.getByLabel('Плеер записи');
  await expect
    .poll(() => player.evaluate((audio: HTMLAudioElement) => audio.duration))
    .toBeCloseTo(10, 0);
  await player.evaluate(async (audio: HTMLAudioElement) => {
    audio.muted = true;
    audio.currentTime = 7;
    await audio.play();
  });
  await expect
    .poll(() => player.evaluate((audio: HTMLAudioElement) => audio.currentTime))
    .toBeGreaterThan(7);

  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Скачать' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('Планёрка (итоги).wav');
  expect(await readFile(await download.path())).toEqual(wav);

  // Покинутая страница остаётся в DOM: запись не должна играть дальше.
  await player.evaluate((audio: HTMLAudioElement) => {
    audio.loop = true;
    return audio.play();
  });
  const media = await player.elementHandle();
  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page).toHaveURL('/');
  await expect
    .poll(() => media!.evaluate((audio: HTMLAudioElement) => audio.paused))
    .toBe(true);
});

test('проигрывает видео с перемоткой', async ({ page, request }) => {
  await openMeeting(page, await createUserWithMeeting(request));

  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Планёрка.webm',
    mimeType: 'video/webm',
    buffer: await recordVideo(page),
  });

  const player = page.getByLabel('Плеер записи');
  await expect
    .poll(() => player.evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBe(64);
  await player.evaluate(async (video: HTMLVideoElement) => {
    video.muted = true;
    video.currentTime = 0.5;
    await video.play();
  });
  await expect
    .poll(() => player.evaluate((video: HTMLVideoElement) => video.currentTime))
    .toBeGreaterThan(0.5);
});

test('предлагает скачать запись, которую браузер не может проиграть', async ({
  page,
  request,
}) => {
  await openMeeting(page, await createUserWithMeeting(request));

  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Сломанная.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('это не звук'),
  });

  await expect(
    page.getByRole('alert').filter({ hasText: 'не может проиграть' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Скачать' })).toBeVisible();
});

test('удаляет запись после подтверждения и принимает новую', async ({
  page,
  request,
}) => {
  await openMeeting(page, await createUserWithMeeting(request));
  const input = page.getByLabel('Файл записи');
  const wav = { name: 'Планёрка.wav', mimeType: 'audio/wav' };
  await input.setInputFiles({ ...wav, buffer: silentWav() });
  const link = page.getByRole('link', { name: 'Скачать' });
  const url = (await link.getAttribute('href'))!;

  const remove = page.getByRole('button', { name: 'Удалить запись' });
  const dialog = page.getByRole('alertdialog');
  await remove.click();
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  // Без подтверждения запись цела.
  await page.reload();
  await expect(link).toBeVisible();
  expect((await request.get(url)).status()).toBe(200);

  await remove.click();
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(input).toBeVisible();
  await expect(link).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Запись встречи' }),
  ).toBeFocused();
  expect((await request.get(url)).status()).toBe(404);

  await input.setInputFiles({
    ...wav,
    name: 'Новая.wav',
    buffer: silentWav(),
  });
  await expect(
    page.getByRole('region', { name: 'Запись встречи' }).getByText('Новая.wav'),
  ).toBeVisible();
});

test('отклоняет неподходящий файл до передачи', async ({ page, request }) => {
  await openMeeting(page, await createUserWithMeeting(request));
  const transfers: string[] = [];
  page.on('request', (sent) => {
    if (sent.method() !== 'GET') transfers.push(sent.url());
  });

  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Повестка.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });

  await expect(
    page.getByRole('alert').filter({ hasText: 'формат' }),
  ).toBeVisible();
  expect(transfers).toEqual([]);
});

test('отменяет загрузку и сразу принимает файл заново', async ({
  page,
  request,
}) => {
  await openMeeting(page, await createUserWithMeeting(request));
  const wav = { name: 'Планёрка.wav', mimeType: 'audio/wav' };
  // Передача замирает на хранилище.
  await page.route(storage, () => {});
  const sent = page.waitForRequest((sent) => sent.method() === 'PUT');

  const input = page.getByLabel('Файл записи');
  await input.setInputFiles({ ...wav, buffer: silentWav() });
  const transfer = await sent;
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Отменить' })).toBeFocused();

  const aborted = page.waitForEvent('requestfailed', (r) => r === transfer);
  await page.getByRole('button', { name: 'Отменить' }).click();
  await aborted;
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(input).toBeEnabled();

  // Новая попытка идёт в настоящее хранилище и вытесняет отменённую.
  await page.unroute(storage);
  await input.setInputFiles({ ...wav, buffer: silentWav() });
  await expect(
    page
      .getByRole('region', { name: 'Запись встречи' })
      .getByText('Планёрка.wav'),
  ).toBeVisible();
});

test('показывает, что запись удалена, даже если ответ потерялся', async ({
  page,
  request,
}) => {
  const user = await createUserWithMeeting(request);
  await openMeeting(page, user);
  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Планёрка.wav',
    mimeType: 'audio/wav',
    buffer: silentWav(),
  });
  await page.getByRole('button', { name: 'Удалить запись' }).click();
  // Server Action выполняется, но ответ до браузера не доходит.
  await page.route(
    (url) => url.pathname === `/meetings/${user.meeting.id}`,
    async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await route.fetch();
      await route.abort();
    },
  );

  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();

  await expect(page.getByLabel('Файл записи')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Запись встречи' }),
  ).toBeFocused();
});

test('не удаляет запись, загруженную взамен показанной', async ({
  page,
  request,
}) => {
  const user = await createUserWithMeeting(request);
  await openMeeting(page, user);
  await page.getByLabel('Файл записи').setInputFiles({
    name: 'Старая.wav',
    mimeType: 'audio/wav',
    buffer: silentWav(),
  });
  await page.getByRole('button', { name: 'Удалить запись' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Старая.wav');

  await replaceRecording(page, user.meeting.id, 'Новая.wav');

  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  const section = page.getByRole('region', { name: 'Запись встречи' });
  await expect(section.getByRole('alert')).toContainText('Запись заменили');
  await expect(section.getByText('Новая.wav')).toBeVisible();
  await expect(section.getByText('Старая.wav')).toHaveCount(0);
  // Запись цела, а не только показана.
  const url = await section
    .getByRole('link', { name: 'Скачать' })
    .getAttribute('href');
  expect((await request.get(url!)).status()).toBe(200);
});
