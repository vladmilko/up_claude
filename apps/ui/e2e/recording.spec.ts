import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { createUserWithMeeting } from './api';

async function openMeeting(
  page: Page,
  {
    email,
    password,
    meeting,
  }: Awaited<ReturnType<typeof createUserWithMeeting>>,
) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.getByRole('link', { name: meeting.title }).click();
  await expect(page).toHaveURL(`/meetings/${meeting.id}`);
}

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
  // Адрес хранилища — как в apps/backend/.env: передача замирает на нём.
  const storage = (url: URL) => url.port === '8333';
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

/** Настоящий WAV из тишины: 8 кГц, 8 бит, моно — 8000 байт в секунду. */
function silentWav(samples = 980) {
  const wav = Buffer.alloc(44 + samples, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples, 40);
  return wav;
}

/** Настоящее секундное видео: WebM, записанный самим браузером с canvas. */
async function recordVideo(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 36;
    const context = canvas.getContext('2d')!;
    const recorder = new MediaRecorder(canvas.captureStream(), {
      mimeType: 'video/webm',
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    let frame = 0;
    // Кадр попадает в поток только после перерисовки canvas.
    const drawing = setInterval(() => {
      context.fillStyle = `hsl(${frame++ * 20}, 60%, 45%)`;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }, 50);
    recorder.start();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await new Promise((resolve) => {
      recorder.onstop = resolve;
      recorder.stop();
    });
    clearInterval(drawing);
    const url = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(new Blob(chunks));
    });
    return url.slice(url.indexOf(',') + 1);
  });
  return Buffer.from(base64, 'base64');
}
