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

/** `null` — backend недоступен. */
async function requestBackend(
  path: string,
  token: string,
): Promise<Response | null> {
  try {
    return await fetch(`${BACKEND_URL}${path}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return null;
  }
}

export async function fetchMeeting(
  token: string,
  id: string,
): Promise<Meeting | 'unauthorized' | 'not-found' | 'unavailable'> {
  const response = await requestBackend(
    `/meetings/${encodeURIComponent(id)}`,
    token,
  );
  if (response?.status === 401) return 'unauthorized';
  // 400 — id не UUID: такой встречи тоже нет.
  if (response?.status === 400 || response?.status === 404) return 'not-found';
  if (!response?.ok) return 'unavailable';
  try {
    return (await response.json()) as Meeting;
  } catch {
    return 'unavailable';
  }
}

export async function fetchMeetings(
  token: string,
): Promise<MeetingGroups | 'unauthorized' | 'unavailable'> {
  const response = await requestBackend('/meetings', token);
  if (response?.status === 401) return 'unauthorized';
  if (!response?.ok) return 'unavailable';
  let meetings: Meeting[];
  try {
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
