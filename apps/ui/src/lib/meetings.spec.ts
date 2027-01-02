// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMeeting, fetchMeetings } from './meetings';

const meeting = (id: string, startsAt: string, endsAt: string) => ({
  id,
  title: id,
  description: null,
  startsAt,
  endsAt,
});

const respond = (response: Response) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

describe('fetchMeetings', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-06-10T12:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('splits meetings into current and past ones, latest first', async () => {
    respond(
      Response.json([
        meeting('old', '2026-06-01T10:00Z', '2026-06-01T11:00Z'),
        meeting('ongoing', '2026-06-10T11:00Z', '2026-06-10T13:00Z'),
        meeting('latest', '2026-06-09T10:00Z', '2026-06-09T11:00Z'),
        meeting('future', '2026-06-11T10:00Z', '2026-06-11T11:00Z'),
        meeting('middle', '2026-06-05T10:00Z', '2026-06-05T11:00Z'),
        meeting('earlier', '2026-06-03T10:00Z', '2026-06-03T11:00Z'),
      ]),
    );

    const result = await fetchMeetings('abc');

    expect(result).toMatchObject({
      current: [
        { id: 'ongoing', isOngoing: true },
        { id: 'future', isOngoing: false },
      ],
      past: [
        { id: 'latest' },
        { id: 'middle' },
        { id: 'earlier' },
        { id: 'old' },
      ],
    });
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3001/meetings',
      expect.objectContaining({
        headers: { authorization: 'Bearer abc' },
        cache: 'no-store',
      }),
    );
  });

  it.each([
    [401, 'unauthorized'],
    [500, 'unavailable'],
  ])('maps status %i to %s', async (status, expected) => {
    respond(new Response(null, { status }));

    await expect(fetchMeetings('abc')).resolves.toBe(expected);
  });

  it('reports an unreachable backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));

    await expect(fetchMeetings('abc')).resolves.toBe('unavailable');
  });
});

describe('fetchMeeting', () => {
  const planning = meeting('1', '2026-06-10T11:00Z', '2026-06-10T12:00Z');

  it('returns the meeting by id', async () => {
    respond(Response.json(planning));

    await expect(fetchMeeting('abc', '1')).resolves.toEqual(planning);
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3001/meetings/1',
      expect.objectContaining({
        headers: { authorization: 'Bearer abc' },
        cache: 'no-store',
      }),
    );
  });

  it('keeps the id within its path segment', async () => {
    respond(Response.json(planning));

    await fetchMeeting('abc', '../auth');

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3001/meetings/..%2Fauth',
      expect.anything(),
    );
  });

  // 400 backend отвечает на id, который не UUID: такой встречи тоже нет.
  it.each([
    [400, 'not-found'],
    [401, 'unauthorized'],
    [404, 'not-found'],
    [500, 'unavailable'],
  ])('maps status %i to %s', async (status, expected) => {
    respond(new Response(null, { status }));

    await expect(fetchMeeting('abc', '1')).resolves.toBe(expected);
  });

  it('reports an unreachable backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));

    await expect(fetchMeeting('abc', '1')).resolves.toBe('unavailable');
  });
});

describe('a broken response body', () => {
  it.each([
    ['fetchMeetings', () => fetchMeetings('abc')],
    ['fetchMeeting', () => fetchMeeting('abc', '1')],
  ])('%s reports the backend as unavailable', async (_name, load) => {
    respond(new Response('<html>'));

    await expect(load()).resolves.toBe('unavailable');
  });
});
