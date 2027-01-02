// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readToken } from '@/lib/session';
import { confirmUpload, deleteRecording, startUpload } from './actions';

vi.mock('@/lib/session', () => ({
  BACKEND_URL: 'http://backend',
  readToken: vi.fn(),
}));

const file = { fileName: 'a.mp3', contentType: 'audio/mpeg', size: 5 };
const upload = { uploadId: 'u1', uploadUrl: 'http://storage/a' };

const respond = (response: Response) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
const status = (code: number) => new Response(null, { status: code });

beforeEach(() => {
  vi.mocked(readToken).mockResolvedValue('abc');
});

describe('startUpload', () => {
  it('asks the backend for an upload link', async () => {
    respond(Response.json(upload, { status: 201 }));

    await expect(startUpload('m/1', file)).resolves.toEqual(upload);
    expect(fetch).toHaveBeenCalledWith(
      'http://backend/meetings/m%2F1/recording/uploads',
      expect.objectContaining({
        method: 'POST',
        headers: {
          authorization: 'Bearer abc',
          'content-type': 'application/json',
        },
        body: JSON.stringify(file),
      }),
    );
  });

  it.each([
    [400, /формат и размер/],
    [409, /уже есть запись/],
    [404, /не найдена/],
    [500, /временно недоступен/],
  ])('explains status %i', async (code, message) => {
    respond(status(code));

    await expect(startUpload('1', file)).resolves.toEqual({
      error: expect.stringMatching(message),
    });
  });

  it('reports a rejected or missing token', async () => {
    respond(status(401));
    await expect(startUpload('1', file)).resolves.toEqual({
      unauthorized: true,
    });

    vi.mocked(readToken).mockResolvedValue(undefined);
    respond(status(200));
    await expect(startUpload('1', file)).resolves.toEqual({
      unauthorized: true,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['is unreachable', () => Promise.reject(new Error('down'))],
    ['answers nonsense', () => Promise.resolve(new Response('<html>'))],
  ])('reports a backend that %s', async (_name, answer) => {
    vi.stubGlobal('fetch', vi.fn(answer));

    await expect(startUpload('1', file)).resolves.toEqual({
      error: expect.stringMatching(/временно недоступен/),
    });
  });
});

describe('confirmUpload', () => {
  it('confirms the attempt', async () => {
    respond(status(200));

    await expect(confirmUpload('1', '../u')).resolves.toEqual({
      uploaded: true,
    });
    expect(fetch).toHaveBeenCalledWith(
      'http://backend/meetings/1/recording/uploads/..%2Fu/confirm',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it.each([404, 409])('gives up the attempt on status %i', async (code) => {
    respond(status(code));

    await expect(confirmUpload('1', 'u')).resolves.toEqual({
      error: expect.stringMatching(/ещё раз/),
    });
  });

  it('keeps the attempt when the backend is unavailable', async () => {
    respond(status(500));

    await expect(confirmUpload('1', 'u')).resolves.toEqual({
      error: expect.stringMatching(/временно недоступен/),
      transient: true,
    });
  });

  it('reports a rejected token', async () => {
    respond(status(401));

    await expect(confirmUpload('1', 'u')).resolves.toEqual({
      unauthorized: true,
    });
  });
});

describe('deleteRecording', () => {
  it('deletes the recording of the meeting', async () => {
    respond(status(204));

    await expect(deleteRecording('m/1', 'r&1')).resolves.toEqual({
      deleted: true,
    });
    expect(fetch).toHaveBeenCalledWith(
      'http://backend/meetings/m%2F1/recording?recordingId=r%261',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it.each([
    [404, /не найдена/],
    [500, /временно недоступен/],
  ])('explains status %i', async (code, message) => {
    respond(status(code));

    await expect(deleteRecording('1', 'r')).resolves.toEqual({
      error: expect.stringMatching(message),
    });
  });

  it('reports a recording that has been replaced', async () => {
    respond(status(409));

    await expect(deleteRecording('1', 'r')).resolves.toEqual({
      replaced: true,
    });
  });

  it('reports a rejected token', async () => {
    respond(status(401));

    await expect(deleteRecording('1', 'r')).resolves.toEqual({
      unauthorized: true,
    });
  });
});
