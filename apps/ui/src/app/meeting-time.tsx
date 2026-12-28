'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

const format = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Время в часовом поясе браузера: сервер его не знает. */
export function MeetingTime({
  startsAt,
  endsAt,
}: {
  startsAt: string;
  endsAt: string;
}) {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return (
    <p className="min-h-5 text-sm tabular-nums">
      {isClient ? (
        <time dateTime={startsAt}>
          {format.formatRange(new Date(startsAt), new Date(endsAt))}
        </time>
      ) : null}
    </p>
  );
}
