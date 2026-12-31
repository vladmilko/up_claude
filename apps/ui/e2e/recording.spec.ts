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

/** Настоящий WAV из тишины: 8 кГц, 8 бит, моно, ровно 1 КБ. */
function silentWav() {
  const wav = Buffer.alloc(1024, 128);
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
  wav.writeUInt32LE(wav.length - 44, 40);
  return wav;
}
