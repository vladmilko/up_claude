import { beforeEach, describe, expect, it, vi } from 'vitest';
import { putFile } from './put-file';

/** Заменяет XMLHttpRequest: у jsdom нет управления ходом передачи. */
class FakeRequest {
  static last: FakeRequest;
  upload: {
    onprogress?: (event: Partial<ProgressEvent>) => void;
  } = {};
  status = 0;
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  open = vi.fn();
  setRequestHeader = vi.fn();
  send = vi.fn();
  abort = vi.fn(() => this.onabort?.());

  constructor() {
    FakeRequest.last = this;
  }

  respond(status: number) {
    this.status = status;
    this.onload?.();
  }
}

const file = new File(['12345'], 'a.mp3', { type: 'audio/mpeg' });

function start() {
  const controller = new AbortController();
  const onProgress = vi.fn();
  const done = putFile('http://storage/a', file, {
    contentType: 'audio/mpeg',
    signal: controller.signal,
    onProgress,
  });
  return { controller, onProgress, done, request: FakeRequest.last };
}

describe('putFile', () => {
  beforeEach(() => {
    vi.stubGlobal('XMLHttpRequest', FakeRequest);
  });

  it('puts the file with its type', async () => {
    const { done, request } = start();

    request.respond(200);

    await expect(done).resolves.toBe(true);
    expect(request.open).toHaveBeenCalledWith('PUT', 'http://storage/a');
    expect(request.setRequestHeader).toHaveBeenCalledWith(
      'content-type',
      'audio/mpeg',
    );
    expect(request.setRequestHeader).toHaveBeenCalledWith('if-none-match', '*');
    expect(request.send).toHaveBeenCalledWith(file);
  });

  // Браузер мог сам повторить PUT, ответ на который потерялся.
  it('treats a file that is already there as sent', async () => {
    const { done, request } = start();

    request.respond(412);

    await expect(done).resolves.toBe(true);
  });

  it('reports how much has been sent', () => {
    const { onProgress, request } = start();

    request.upload.onprogress!({
      lengthComputable: true,
      loaded: 1,
      total: 4,
    });
    request.upload.onprogress!({
      lengthComputable: false,
      loaded: 2,
      total: 0,
    });

    expect(onProgress.mock.calls).toEqual([[25]]);
  });

  it.each([
    ['refuses the file', (request: FakeRequest) => request.respond(403)],
    ['breaks the connection', (request: FakeRequest) => request.onerror!()],
  ])('fails when the storage %s', async (_name, answer) => {
    const { done, request } = start();

    answer(request);

    await expect(done).resolves.toBe(false);
  });

  it('stops the transfer on abort', async () => {
    const { controller, done, request } = start();

    controller.abort();

    await expect(done).resolves.toBe(false);
    expect(request.abort).toHaveBeenCalled();
  });

  it('does not start when already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    FakeRequest.last = undefined as unknown as FakeRequest;

    const done = putFile('http://storage/a', file, {
      contentType: 'audio/mpeg',
      signal: controller.signal,
      onProgress: vi.fn(),
    });

    await expect(done).resolves.toBe(false);
    expect(FakeRequest.last).toBeUndefined();
  });
});
