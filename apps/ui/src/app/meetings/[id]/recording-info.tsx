'use client';

import { buttonVariants } from '@heroui/react';
import { formatSize } from '@/lib/recording-file';
import type { PlayableRecording } from '@/lib/recordings';
import { DeleteRecording } from './delete-recording';
import { RecordingPlayer } from './recording-player';
import { useIsClient } from '@/lib/use-is-client';

const format = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function RecordingInfo({
  meetingId,
  recording,
}: {
  meetingId: string;
  recording: PlayableRecording;
}) {
  // Дата — в часовом поясе браузера: сервер его не знает.
  const isClient = useIsClient();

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
      <div className="flex flex-wrap gap-3">
        {/* Имя файла задаёт хранилище: `download` на чужом origin не действует. */}
        <a
          href={recording.downloadUrl}
          className={buttonVariants({
            variant: 'tertiary',
            className: 'min-h-11',
          })}
        >
          Скачать
        </a>
        <DeleteRecording meetingId={meetingId} fileName={recording.fileName} />
      </div>
    </div>
  );
}
