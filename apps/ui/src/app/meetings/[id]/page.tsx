import { Skeleton } from '@heroui/react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { fetchMeeting } from '@/lib/meetings';
import { fetchRecording } from '@/lib/recordings';
import { readToken } from '@/lib/session';
import { MeetingTime } from '../../meeting-time';
import { RetryButton } from '../../retry-button';
import { MeetingShell, SHELL_CLASS } from '../meeting-shell';
import { RecordingSection } from './recording-section';

export const metadata: Metadata = {
  title: 'Встреча',
};

export default function MeetingPage({ params }: PageProps<'/meetings/[id]'>) {
  return (
    <Suspense fallback={<MeetingSkeleton />}>
      <MeetingDetails params={params} />
    </Suspense>
  );
}

async function MeetingDetails({
  params,
}: Pick<PageProps<'/meetings/[id]'>, 'params'>) {
  const token = await readToken();
  if (!token) redirect('/login');

  const { id } = await params;
  const [meeting, recording] = await Promise.all([
    fetchMeeting(token, id),
    fetchRecording(token, id),
  ]);
  if (meeting === 'unauthorized' || recording === 'unauthorized') {
    redirect('/login');
  }
  if (meeting === 'not-found') notFound();

  return (
    <MeetingShell>
      {meeting === 'unavailable' ? (
        <div role="alert" className="flex flex-col items-start gap-4">
          <p className="text-danger">
            Не удалось загрузить встречу. Сервис временно недоступен.
          </p>
          <RetryButton />
        </div>
      ) : (
        <>
          <article className="flex flex-col gap-4">
            <h1 className="font-display text-3xl font-medium tracking-tight wrap-anywhere sm:text-4xl">
              {meeting.title}
            </h1>
            <MeetingTime startsAt={meeting.startsAt} endsAt={meeting.endsAt} />
            {meeting.description ? (
              <p className="wrap-anywhere whitespace-pre-wrap">
                {meeting.description}
              </p>
            ) : null}
          </article>
          <RecordingSection meetingId={id} state={recording} />
        </>
      )}
    </MeetingShell>
  );
}

function MeetingSkeleton() {
  return (
    <main aria-busy aria-label="Загрузка встречи" className={SHELL_CLASS}>
      <Skeleton className="h-6 w-32 rounded-lg" />
      <Skeleton className="h-10 w-64 rounded-lg" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </main>
  );
}
