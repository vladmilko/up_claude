import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmUpload, startUpload } from './actions';
import { RecordingUpload } from './recording-upload';

const router = vi.hoisted(() => ({ refresh: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  startUpload: vi.fn(),
  confirmUpload: vi.fn(),
}));

const mp3 = new File(['12345'], 'Планёрка.mp3', { type: 'audio/mpeg' });

function setup(maxSizeBytes = 100) {
  // Проверку формата делает компонент, а не атрибут accept.
  const user = userEvent.setup({ applyAccept: false });
  render(<RecordingUpload meetingId="m1" maxSizeBytes={maxSizeBytes} />);
  const input = screen.getByLabelText<HTMLInputElement>('Файл записи');
  return { input, choose: (file: File) => user.upload(input, file) };
}

const alertText = () => screen.getByRole('alert').textContent;

describe('RecordingUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response()));
    vi.mocked(startUpload).mockResolvedValue({
      uploadId: 'u1',
      uploadUrl: 'http://storage/a',
    });
    vi.mocked(confirmUpload).mockResolvedValue({ uploaded: true });
  });

  it('states the formats and the limit', () => {
    const { input } = setup(1024 ** 3);

    const hint = document.getElementById(
      input.getAttribute('aria-describedby')!,
    );
    expect(hint?.textContent).toMatch(/MP3, M4A, WAV, OGG, MP4.*WebM.*1\sГБ/);
  });

  // Пользователь открыл выбор файла и закрыл его.
  it('ignores a cancelled choice', () => {
    const { input } = setup();

    fireEvent.change(input, { target: { files: [] } });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(startUpload).not.toHaveBeenCalled();
  });

  it('sends the file straight to the storage and confirms it', async () => {
    const { choose } = setup();

    await choose(mp3);

    expect(startUpload).toHaveBeenCalledWith('m1', {
      fileName: 'Планёрка.mp3',
      contentType: 'audio/mpeg',
      size: 5,
    });
    expect(fetch).toHaveBeenCalledWith('http://storage/a', {
      method: 'PUT',
      headers: { 'content-type': 'audio/mpeg' },
      body: mp3,
    });
    expect(confirmUpload).toHaveBeenCalledWith('m1', 'u1');
    expect(router.refresh).toHaveBeenCalled();
  });

  it('shows that the upload is running', async () => {
    let finish: (response: Response) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (finish = resolve))),
    );
    const { input, choose } = setup();

    await choose(mp3);

    expect(screen.getByText(/Загружаем/)).toBeTruthy();
    expect(input.disabled).toBe(true);

    await act(async () => finish(new Response()));
  });

  it('rejects an unsuitable file before the transfer', async () => {
    const { choose } = setup();

    await choose(new File(['x'], 'a.pdf', { type: 'application/pdf' }));

    expect(alertText()).toMatch(/формат/i);
    expect(startUpload).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows why the upload could not start and rereads the page', async () => {
    vi.mocked(startUpload).mockResolvedValue({ error: 'Уже есть запись' });
    const { input, choose } = setup();

    await choose(mp3);

    expect(alertText()).toBe('Уже есть запись');
    expect(fetch).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
    expect(input.disabled).toBe(false);
  });

  it.each([
    ['refuses the file', () => new Response(null, { status: 403 })],
    [
      'is unreachable',
      () => {
        throw new TypeError('network');
      },
    ],
  ])('reports a storage that %s', async (_name, answer) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => answer()),
    );
    const { choose } = setup();

    await choose(mp3);

    expect(alertText()).toMatch(/передать файл/);
    expect(confirmUpload).not.toHaveBeenCalled();
  });

  it('shows why the upload was not confirmed', async () => {
    vi.mocked(confirmUpload).mockResolvedValue({ error: 'Ещё раз' });
    const { choose } = setup();

    await choose(mp3);

    expect(alertText()).toBe('Ещё раз');
  });

  it('reports a lost connection to the app', async () => {
    vi.mocked(startUpload).mockRejectedValue(new Error('down'));
    const { choose } = setup();

    await choose(mp3);

    expect(alertText()).toMatch(/временно недоступен/);
  });

  it.each([
    [
      'start',
      () => vi.mocked(startUpload).mockResolvedValue({ unauthorized: true }),
    ],
    [
      'confirm',
      () => vi.mocked(confirmUpload).mockResolvedValue({ unauthorized: true }),
    ],
  ])('leads to the login when %s is unauthorized', async (_name, arrange) => {
    arrange();
    const { choose } = setup();

    await choose(mp3);

    expect(router.replace).toHaveBeenCalledWith('/login');
  });

  it('clears the previous error on a new attempt', async () => {
    const { choose } = setup();
    await choose(new File(['x'], 'a.pdf', { type: 'application/pdf' }));

    await choose(mp3);

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
