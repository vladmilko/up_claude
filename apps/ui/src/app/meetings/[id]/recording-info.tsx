'use client';

import { useSyncExternalStore } from 'react';
import { formatSize } from '@/lib/recording-file';
import type { Recording } from '@/lib/recordings';

const subscribe = () => () => {};

const format = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function RecordingInfo({ recording }: { recording: Recording }) {
  // Дата — в часовом поясе браузера: сервер его не знает.
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium wrap-anywhere">{recording.fileName}</p>
      <p className="min-h-5 text-sm text-muted tabular-nums">
        {formatSize(recording.size)}
        {isClient ? (
          <>
            {' · загружена '}
            <time dateTime={recording.uploadedAt}>
              {format.format(new Date(recording.uploadedAt))}
            </time>
          </>
        ) : null}
      </p>
    </div>
  );
}
