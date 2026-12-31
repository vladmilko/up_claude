import { Card, Chip } from '@heroui/react';
import Link from 'next/link';
import type { Meeting } from '@/lib/meetings';
import { MeetingTime } from './meeting-time';

export function MeetingCard({
  meeting,
  isOngoing = false,
}: {
  meeting: Meeting;
  isOngoing?: boolean;
}) {
  return (
    // Ссылка растянута на всю карточку, а называется только заголовком.
    <Card className="relative transition-colors hover:bg-surface-hover">
      <Card.Header className="gap-2">
        <div className="flex items-start justify-between gap-3">
          <Card.Title className="min-w-0 text-base wrap-anywhere">
            <Link
              href={`/meetings/${meeting.id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-focus"
            >
              {meeting.title}
            </Link>
          </Card.Title>
          {isOngoing ? (
            <Chip color="success" variant="soft" className="shrink-0">
              Идёт сейчас
            </Chip>
          ) : null}
        </div>
        <MeetingTime startsAt={meeting.startsAt} endsAt={meeting.endsAt} />
        {meeting.description ? (
          <Card.Description className="line-clamp-3 wrap-anywhere">
            {meeting.description}
          </Card.Description>
        ) : null}
      </Card.Header>
    </Card>
  );
}
