import 'server-only';
import { BACKEND_URL } from './session';

export interface Meeting {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
}

export interface MeetingGroups {
  /** Ещё не закончившиеся, ближайшие первыми. */
  current: (Meeting & { isOngoing: boolean })[];
  /** Три последние прошедшие, самая свежая первой. */
  recent: Meeting[];
}

const RECENT_LIMIT = 3;

export async function fetchMeetings(
  token: string,
): Promise<MeetingGroups | 'unauthorized' | 'unavailable'> {
  let meetings: Meeting[];
  try {
    const response = await fetch(`${BACKEND_URL}/meetings`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return 'unauthorized';
    if (!response.ok) return 'unavailable';
    meetings = (await response.json()) as Meeting[];
  } catch {
    return 'unavailable';
  }

  const now = Date.now();
  const hasEnded = (meeting: Meeting) => Date.parse(meeting.endsAt) <= now;

  return {
    current: meetings
      .filter((meeting) => !hasEnded(meeting))
      .map((meeting) => ({
        ...meeting,
        isOngoing: Date.parse(meeting.startsAt) <= now,
      })),
    recent: meetings
      .filter(hasEnded)
      .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))
      .slice(0, RECENT_LIMIT),
  };
}
