'use client';

import { buttonVariants } from '@heroui/react';
import { useSyncExternalStore } from 'react';
import { formatSize } from '@/lib/recording-file';
import type { PlayableRecording } from '@/lib/recordings';
import { RecordingPlayer } from './recording-player';

const subscribe = () => () => {};

const format = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function RecordingInfo({ recording }: { recording: PlayableRecording }) {
  // Дата — в часовом поясе браузера: сервер его не знает.
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return (
    <div className="flex w-full flex-col items-start gap-3">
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
      <RecordingPlayer
        src={recording.playbackUrl}
        contentType={recording.contentType}
      />
      {/* Имя файла задаёт хранилище: `download` на чужом origin не действует. */}
      <a
        href={recording.downloadUrl}
        className={buttonVariants({ variant: 'tertiary' })}
      >
        Скачать
      </a>
    </div>
  );
}
