// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMeetings } from './meetings';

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

  it('splits meetings into current and three latest past ones', async () => {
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
      recent: [{ id: 'latest' }, { id: 'middle' }, { id: 'earlier' }],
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
