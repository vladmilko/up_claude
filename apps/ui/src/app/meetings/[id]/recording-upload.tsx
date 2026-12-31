'use client';

import { Alert, Button, ProgressBar, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type ChangeEvent } from 'react';
import { flushSync } from 'react-dom';
import { putFile } from '@/lib/put-file';
import { ACCEPT, checkFile, FORMATS, formatSize } from '@/lib/recording-file';
import { confirmUpload, startUpload } from './actions';

/**
 * `null` — передано и подтверждено. `uploadId` — файл уже в хранилище,
 * повторить нужно только подтверждение.
 */
type Outcome =
  { unauthorized: true } | { error: string; uploadId?: string } | null;

const UNAVAILABLE = 'Сервис временно недоступен.';

async function confirm(meetingId: string, uploadId: string): Promise<Outcome> {
  const confirmed = await confirmUpload(meetingId, uploadId).catch(() => ({
    error: UNAVAILABLE,
    transient: true,
  }));
  if ('uploaded' in confirmed) return null;
  if ('transient' in confirmed) return { error: confirmed.error, uploadId };
  return confirmed;
}

/** Файл идёт из браузера прямо в хранилище, через `ui` — только ссылка. */
async function upload(
  meetingId: string,
  file: File,
  contentType: string,
  {
    signal,
    onProgress,
    onConfirm,
  }: {
    signal: AbortSignal;
    onProgress: (percent: number) => void;
    onConfirm: () => void;
  },
): Promise<Outcome> {
  const started = await startUpload(meetingId, {
    fileName: file.name,
    contentType,
    size: file.size,
  });
  if (!('uploadUrl' in started)) return started;
  if (signal.aborted) return null;

  const stored = await putFile(started.uploadUrl, file, {
    contentType,
    signal,
    onProgress,
  });
  if (!stored) return { error: 'Не удалось передать файл.' };

  onConfirm();
  return confirm(meetingId, started.uploadId);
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
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const attemptRef = useRef<AbortController>(null);
  /** Сколько передано, затем подтверждение; `null` — загрузки нет. */
  const [progress, setProgress] = useState<number | 'confirming' | null>(null);
  const [failure, setFailure] = useState<{
    message: string;
    retry?: () => void;
  } | null>(null);
  const isUploading = progress !== null;

  /** С `uploadId` файл не передаётся: повторяется только подтверждение. */
  async function start(file: File, contentType: string, uploadId?: string) {
    const attempt = new AbortController();
    attemptRef.current = attempt;
    // Выбор файла блокируется, а «Повторить» исчезает: фокус не должен пропасть.
    flushSync(() => {
      setFailure(null);
      setProgress(uploadId ? 'confirming' : 0);
    });
    (cancelRef.current ?? statusRef.current)?.focus();

    const outcome = await (
      uploadId
        ? confirm(meetingId, uploadId)
        : upload(meetingId, file, contentType, {
            signal: attempt.signal,
            onProgress: setProgress,
            onConfirm: () => setProgress('confirming'),
          })
    ).catch((): Outcome => ({ error: UNAVAILABLE }));
    // Отменённая попытка не должна менять экран: уже может идти новая.
    if (attempt.signal.aborted) return;

    if (outcome && 'unauthorized' in outcome) {
      router.replace('/login');
      return;
    }
    if (outcome) {
      setFailure({
        message: outcome.error,
        retry: () => void start(file, contentType, outcome.uploadId),
      });
    }
    setProgress(null);
    // И после отказа: запись могли загрузить в другом окне.
    router.refresh();
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    // Чтобы тот же файл можно было выбрать ещё раз.
    input.value = '';
    if (!file) return;

    const checked = checkFile(file, maxSizeBytes);
    if ('error' in checked) {
      setFailure({ message: checked.error });
      return;
    }
    void start(file, checked.contentType);
  }

  function cancel() {
    attemptRef.current?.abort();
    // Кнопка исчезнет: фокус возвращается к выбору файла, уже доступному.
    flushSync(() => setProgress(null));
    inputRef.current?.focus();
  }

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <label htmlFor={inputId} className="font-medium">
        Файл записи
      </label>
      <input
        ref={inputRef}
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
        <div className="flex w-full flex-col items-start gap-3">
          <p
            ref={statusRef}
            tabIndex={-1}
            role="status"
            className="flex items-center gap-2"
          >
            {progress === 'confirming' ? (
              <>
                <Spinner size="sm" aria-hidden />
                Проверяем файл…
              </>
            ) : (
              'Загружаем… Не закрывайте страницу.'
            )}
          </p>
          {progress === 'confirming' ? null : (
            <>
              <ProgressBar
                aria-label="Прогресс загрузки"
                value={progress}
                className="w-full"
              >
                <ProgressBar.Output className="tabular-nums" />
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
              <Button ref={cancelRef} variant="secondary" onPress={cancel}>
                Отменить
              </Button>
            </>
          )}
        </div>
      ) : null}
      {failure ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{failure.message}</Alert.Title>
          </Alert.Content>
          {failure.retry ? (
            <Button size="sm" variant="secondary" onPress={failure.retry}>
              Повторить
            </Button>
          ) : null}
        </Alert>
      ) : null}
    </div>
  );
}
