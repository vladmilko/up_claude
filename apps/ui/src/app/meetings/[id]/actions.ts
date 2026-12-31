'use server';

import { requestBackend } from '@/lib/backend';
import { readToken } from '@/lib/session';

type Failure = { unauthorized: true } | { error: string };

export type StartUploadResult =
  { uploadId: string; uploadUrl: string } | Failure;

export type ConfirmUploadResult = { uploaded: true } | Failure;

const UNAVAILABLE = 'Сервис временно недоступен. Попробуйте ещё раз.';
const NOT_FOUND = 'Встреча не найдена.';

async function post(
  path: string,
  messages: Partial<Record<number, string>>,
  body?: unknown,
): Promise<Response | Failure> {
  const token = await readToken();
  if (!token) return { unauthorized: true };

  const response = await requestBackend(path, token, { method: 'POST', body });
  if (response?.status === 401) return { unauthorized: true };
  if (!response?.ok) {
    return { error: messages[response?.status ?? 0] ?? UNAVAILABLE };
  }
  return response;
}

const uploadsPath = (meetingId: string) =>
  `/meetings/${encodeURIComponent(meetingId)}/recording/uploads`;

export async function startUpload(
  meetingId: string,
  file: { fileName: string; contentType: string; size: number },
): Promise<StartUploadResult> {
  const response = await post(
    uploadsPath(meetingId),
    {
      400: 'Файл не подходит: проверьте формат и размер.',
      404: NOT_FOUND,
      409: 'У встречи уже есть запись или загрузка начата в другом окне.',
    },
    file,
  );
  if (!(response instanceof Response)) return response;
  try {
    return (await response.json()) as { uploadId: string; uploadUrl: string };
  } catch {
    return { error: UNAVAILABLE };
  }
}

export async function confirmUpload(
  meetingId: string,
  uploadId: string,
): Promise<ConfirmUploadResult> {
  const failed = 'Загрузка не завершена. Выберите файл ещё раз.';
  const response = await post(
    `${uploadsPath(meetingId)}/${encodeURIComponent(uploadId)}/confirm`,
    { 404: failed, 409: failed },
  );
  return response instanceof Response ? { uploaded: true } : response;
}
