import { buttonVariants, Skeleton } from '@heroui/react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { fetchMeetings } from '@/lib/meetings';
import { emailFromToken, readToken } from '@/lib/session';
import { LogoutButton } from './logout-button';
import { MeetingCard } from './meeting-card';
import { RetryButton } from './retry-button';

export const metadata: Metadata = {
  title: 'Мои встречи',
};

const RECENT_LIMIT = 3;

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const token = await readToken();
  if (!token) redirect('/login');

  const meetings = await fetchMeetings(token);
  if (meetings === 'unauthorized') redirect('/login');

  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-4 px-6 py-4">
          <p className="font-display hidden text-sm tracking-[0.3em] uppercase sm:block">
            Встречи
          </p>
          <p className="min-w-0 flex-1 truncate text-muted sm:text-right">
            <span className="sr-only">Вы вошли как </span>
            {emailFromToken(token)}
          </p>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-12 px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Мои встречи
          </h1>
          <Link
            href="/meetings/new"
            className={buttonVariants({ className: 'min-h-11' })}
          >
            Создать встречу
          </Link>
        </div>

        {meetings === 'unavailable' ? (
          <div role="alert" className="flex flex-col items-start gap-4">
            <p className="text-danger">
              Не удалось загрузить встречи. Сервис временно недоступен.
            </p>
            <RetryButton />
          </div>
        ) : (
          <>
            <section
              aria-labelledby="current-heading"
              className="flex flex-col gap-4"
            >
              <h2 id="current-heading" className="text-xl font-semibold">
                Текущие
              </h2>
              {meetings.current.length > 0 ? (
                <ul className="flex flex-col gap-3">
                  {meetings.current.map((meeting) => (
                    <li key={meeting.id}>
                      <MeetingCard
                        meeting={meeting}
                        isOngoing={meeting.isOngoing}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-muted">
                  Запланированных встреч пока нет.
                </p>
              )}
            </section>

            {meetings.past.length > 0 ? (
              <section
                aria-labelledby="recent-heading"
                className="flex flex-col gap-4"
              >
                <h2 id="recent-heading" className="text-xl font-semibold">
                  Последние прошедшие
                </h2>
                <ul className="flex flex-col gap-3">
                  {meetings.past.slice(0, RECENT_LIMIT).map((meeting) => (
                    <li key={meeting.id}>
                      <MeetingCard meeting={meeting} />
                    </li>
                  ))}
                </ul>
                <Link
                  href="/meetings/past"
                  className="inline-flex min-h-11 items-center self-start text-muted underline underline-offset-4 hover:text-foreground"
                >
                  Все прошедшие встречи
                </Link>
              </section>
            ) : null}
          </>
        )}
      </main>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      {/* Место под шапку, чтобы контент не прыгал после загрузки. */}
      <div aria-hidden className="h-[77px] border-b border-border" />
      <main
        aria-busy
        aria-label="Загрузка встреч"
        className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-10"
      >
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </main>
    </>
  );
}
