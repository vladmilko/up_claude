'use client';

import { Alert, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useId, useState, type ChangeEvent } from 'react';
import { ACCEPT, checkFile, FORMATS, formatSize } from '@/lib/recording-file';
import { confirmUpload, startUpload } from './actions';

/** `null` — передано и подтверждено. */
type Outcome = { unauthorized: true } | { error: string } | null;

/** Файл идёт из браузера прямо в хранилище, через `ui` — только ссылка. */
async function upload(
  meetingId: string,
  file: File,
  contentType: string,
): Promise<Outcome> {
  const started = await startUpload(meetingId, {
    fileName: file.name,
    contentType,
    size: file.size,
  });
  if (!('uploadUrl' in started)) return started;

  const stored = await fetch(started.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': contentType },
    body: file,
  }).catch(() => null);
  if (!stored?.ok) {
    return { error: 'Не удалось передать файл. Выберите его ещё раз.' };
  }

  const confirmed = await confirmUpload(meetingId, started.uploadId);
  return 'uploaded' in confirmed ? null : confirmed;
}

export function RecordingUpload({
  meetingId,
  maxSizeBytes,
}: {
  meetingId: string;
  maxSizeBytes: number;
}) {
  const router = useRouter();
  const inputId = useId();
  const hintId = useId();
  const [isUploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    // Чтобы тот же файл можно было выбрать ещё раз.
    input.value = '';
    if (!file) return;

    const checked = checkFile(file, maxSizeBytes);
    if ('error' in checked) {
      setError(checked.error);
      return;
    }

    setError(null);
    setUploading(true);
    const outcome = await upload(meetingId, file, checked.contentType).catch(
      () => ({ error: 'Сервис временно недоступен. Попробуйте ещё раз.' }),
    );
    if (outcome && 'unauthorized' in outcome) {
      router.replace('/login');
      return;
    }
    setError(outcome?.error ?? null);
    setUploading(false);
    // И после отказа: запись могли загрузить в другом окне.
    router.refresh();
  }

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <label htmlFor={inputId} className="font-medium">
        Файл записи
      </label>
      <input
        id={inputId}
        type="file"
        accept={ACCEPT}
        aria-describedby={hintId}
        disabled={isUploading}
        onChange={handleChange}
        className="max-w-full text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-accent file:px-4 file:py-2 file:font-medium file:text-accent-foreground disabled:opacity-50"
      />
      <p id={hintId} className="text-sm text-muted">
        {FORMATS}, до {formatSize(maxSizeBytes)}.
      </p>
      {isUploading ? (
        <p role="status" className="flex items-center gap-2">
          <Spinner size="sm" />
          Загружаем… Не закрывайте страницу.
        </p>
      ) : null}
      {error ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{error}</Alert.Title>
          </Alert.Content>
        </Alert>
      ) : null}
    </div>
  );
}
