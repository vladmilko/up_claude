import { expect, type Page } from '@playwright/test';
import type { createUserWithMeeting } from './api';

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
