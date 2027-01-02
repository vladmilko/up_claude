'use client';

import { Alert, buttonVariants } from '@heroui/react';
import { useLayoutEffect, useState } from 'react';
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
  const [replacedId, setReplacedId] = useState<string | null>(null);
  // Покинутая страница сохраняет состояние: при возврате объяснять уже нечего.
  useLayoutEffect(() => () => setReplacedId(null), []);
  // Пока страница не перечиталась, ниже ещё прежняя запись.
  const replaced = replacedId !== null && replacedId !== recording.id;

  return (
    <div className="flex w-full flex-col items-start gap-3">
      {replaced ? (
        <Alert status="warning" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Запись заменили</Alert.Title>
            <Alert.Description>
              Пока страница была открыта, вместо прежней записи загрузили
              другую. Она показана ниже и не удалена.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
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
        <DeleteRecording
          meetingId={meetingId}
          recordingId={recording.id}
          fileName={recording.fileName}
          onReplaced={setReplacedId}
        />
      </div>
    </div>
  );
}
