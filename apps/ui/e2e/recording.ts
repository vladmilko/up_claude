import { expect, type Page } from '@playwright/test';
import type { createUserWithMeeting } from './api';

/** Адрес хранилища — как в apps/backend/.env. */
export const storage = (url: URL) => url.port === '8333';

export async function openMeeting(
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

/** Во второй вкладке запись встречи удаляют и загружают другую. */
export async function replaceRecording(
  page: Page,
  meetingId: string,
  name: string,
) {
  const other = await page.context().newPage();
  await other.goto(`/meetings/${meetingId}`);
  // Действия до гидратации теряются.
  await other.waitForLoadState('networkidle');
  await other.getByRole('button', { name: 'Удалить запись' }).click();
  await other
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await other
    .getByLabel('Файл записи')
    .setInputFiles({ name, mimeType: 'audio/wav', buffer: silentWav() });
  await expect(other.getByRole('link', { name: 'Скачать' })).toBeVisible();
  await other.close();
}

/** Настоящий WAV из тишины: 8 кГц, 8 бит, моно — 8000 байт в секунду. */
export function silentWav(samples = 980) {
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
export async function recordVideo(page: Page) {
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
