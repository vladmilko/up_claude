'use server';

import { requestBackend } from '@/lib/backend';
import { readToken } from '@/lib/session';

type Failure = { unauthorized: true } | { error: string };

export type StartUploadResult =
  { uploadId: string; uploadUrl: string } | Failure;

/** `transient` — попытка на backend цела: достаточно подтвердить ещё раз. */
export type ConfirmUploadResult =
  { uploaded: true } | { error: string; transient: true } | Failure;

const UNAVAILABLE = 'Сервис временно недоступен. Попробуйте ещё раз.';
const NOT_FOUND = 'Встреча не найдена.';

async function send(
  method: 'POST' | 'DELETE',
  path: string,
  messages: Partial<Record<number, string>>,
  body?: unknown,
): Promise<Response | Failure> {
  const token = await readToken();
  if (!token) return { unauthorized: true };

  const response = await requestBackend(path, token, { method, body });
  if (response?.status === 401) return { unauthorized: true };
  if (!response?.ok) {
    return { error: messages[response?.status ?? 0] ?? UNAVAILABLE };
  }
  return response;
}

const recordingPath = (meetingId: string) =>
  `/meetings/${encodeURIComponent(meetingId)}/recording`;

const uploadsPath = (meetingId: string) =>
  `${recordingPath(meetingId)}/uploads`;

export async function startUpload(
  meetingId: string,
  file: { fileName: string; contentType: string; size: number },
): Promise<StartUploadResult> {
  const response = await send(
    'POST',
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
  const failed = 'Загрузка не завершена. Попробуйте ещё раз.';
  const response = await send(
    'POST',
    `${uploadsPath(meetingId)}/${encodeURIComponent(uploadId)}/confirm`,
    { 404: failed, 409: failed },
  );
  if (response instanceof Response) return { uploaded: true };
  if ('error' in response && response.error === UNAVAILABLE) {
    return { ...response, transient: true };
  }
  return response;
}

/** `replaced` — у встречи уже другая запись, и она не удалена. */
export async function deleteRecording(
  meetingId: string,
  recordingId: string,
): Promise<{ deleted: true } | { replaced: true } | Failure> {
  const replaced = 'Запись заменили.';
  const response = await send(
    'DELETE',
    `${recordingPath(meetingId)}?recordingId=${encodeURIComponent(recordingId)}`,
    { 404: NOT_FOUND, 409: replaced },
  );
  if (response instanceof Response) return { deleted: true };
  if ('error' in response && response.error === replaced) {
    return { replaced: true };
  }
  return response;
}
