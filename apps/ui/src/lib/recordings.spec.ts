// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { fetchRecording } from './recordings';

const respond = (response: Response) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

describe('fetchRecording', () => {
  const state = { recording: null, maxSizeBytes: 100 };

  it('returns the recording state of the meeting', async () => {
    respond(Response.json(state));

    await expect(fetchRecording('abc', '../1')).resolves.toEqual(state);
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3001/meetings/..%2F1/recording',
      expect.objectContaining({
        headers: { authorization: 'Bearer abc' },
        cache: 'no-store',
      }),
    );
  });

  it.each([
    ['a rejected token', new Response(null, { status: 401 }), 'unauthorized'],
    ['an error', new Response(null, { status: 500 }), 'unavailable'],
    ['a broken body', new Response('<html>'), 'unavailable'],
  ])('reports %s', async (_name, response, expected) => {
    respond(response);

    await expect(fetchRecording('abc', '1')).resolves.toBe(expected);
  });

  it('reports an unreachable backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));

    await expect(fetchRecording('abc', '1')).resolves.toBe('unavailable');
  });
});
