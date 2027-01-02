import { Skeleton } from '@heroui/react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { fetchMeetings } from '@/lib/meetings';
import { readToken } from '@/lib/session';
import { MeetingCard } from '../../meeting-card';
import { RetryButton } from '../../retry-button';
import { MeetingShell, SHELL_CLASS } from '../meeting-shell';

export const metadata: Metadata = {
  title: 'Прошедшие встречи',
};

export default function PastMeetingsPage() {
  return (
    <Suspense fallback={<PastSkeleton />}>
      <PastMeetings />
    </Suspense>
  );
}

async function PastMeetings() {
  const token = await readToken();
  if (!token) redirect('/login');

  const meetings = await fetchMeetings(token);
  if (meetings === 'unauthorized') redirect('/login');

  return (
    <MeetingShell>
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
        Прошедшие встречи
      </h1>
      {meetings === 'unavailable' ? (
        <div role="alert" className="flex flex-col items-start gap-4">
          <p className="text-danger">
            Не удалось загрузить встречи. Сервис временно недоступен.
          </p>
          <RetryButton />
        </div>
      ) : meetings.past.length > 0 ? (
        <ul className="flex w-full flex-col gap-3">
          {meetings.past.map((meeting) => (
            <li key={meeting.id}>
              <MeetingCard meeting={meeting} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="w-full rounded-2xl border border-dashed border-border px-5 py-8 text-center text-muted">
          Прошедших встреч пока нет.
        </p>
      )}
    </MeetingShell>
  );
}

function PastSkeleton() {
  return (
    <main aria-busy aria-label="Загрузка встреч" className={SHELL_CLASS}>
      <Skeleton className="h-6 w-32 rounded-lg" />
      <Skeleton className="h-10 w-64 rounded-lg" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </main>
  );
}
