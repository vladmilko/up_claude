import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { putFile } from '@/lib/put-file';
import { confirmUpload, startUpload } from './actions';
import { RecordingSection } from './recording-section';
import { RecordingUpload } from './recording-upload';

const router = vi.hoisted(() => ({ refresh: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  startUpload: vi.fn(),
  confirmUpload: vi.fn(),
}));
vi.mock('@/lib/put-file', () => ({ putFile: vi.fn() }));

const mp3 = new File(['12345'], 'Планёрка.mp3', { type: 'audio/mpeg' });

function setup(maxSizeBytes = 100) {
  // Проверку формата делает компонент, а не атрибут accept.
  const user = userEvent.setup({ applyAccept: false });
  render(<RecordingUpload meetingId="m1" maxSizeBytes={maxSizeBytes} />);
  const input = screen.getByLabelText<HTMLInputElement>('Файл записи');
  return { input, choose: (file: File) => user.upload(input, file) };
}

const alertText = () => screen.getByRole('alert').textContent;
const button = (name: string) => screen.queryByRole('button', { name });
const percent = () =>
  screen.getByRole('progressbar').getAttribute('aria-valuenow');

/** Передача, которой тест управляет вручную. */
function holdTransfer() {
  const transfer = {} as {
    progress: (percent: number) => void;
    finish: (stored: boolean) => Promise<void>;
    signal: AbortSignal;
  };
  vi.mocked(putFile).mockImplementation(
    (_url, _file, { signal, onProgress }) =>
      new Promise<boolean>((resolve) => {
        transfer.signal = signal;
        transfer.progress = (value) => act(() => onProgress(value));
        transfer.finish = (stored) => act(async () => resolve(stored));
        signal.addEventListener('abort', () => resolve(false));
      }),
  );
  return transfer;
}

describe('RecordingUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(putFile).mockResolvedValue(true);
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
    expect(putFile).toHaveBeenCalledWith(
      'http://storage/a',
      mp3,
      expect.objectContaining({ contentType: 'audio/mpeg' }),
    );
    expect(confirmUpload).toHaveBeenCalledWith('m1', 'u1');
    expect(router.refresh).toHaveBeenCalled();
  });

  it('shows how much of the file has been sent', async () => {
    const transfer = holdTransfer();
    const { input, choose } = setup();

    await choose(mp3);

    expect(screen.getByRole('status').textContent).toMatch(/Загружаем/);
    expect(input.disabled).toBe(true);
    expect(percent()).toBe('0');

    transfer.progress(40);

    expect(percent()).toBe('40');
    await transfer.finish(true);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  // Подтверждение — запрос к backend, прервать его из браузера нельзя.
  it('offers no cancel while the upload is being confirmed', async () => {
    vi.mocked(confirmUpload).mockReturnValue(new Promise(() => {}));
    const { choose } = setup();

    await choose(mp3);

    expect(screen.getByRole('status').textContent).toMatch(/Проверяем/);
    expect(button('Отменить')).toBeNull();
  });

  // Выбор файла блокируется: фокус с клавиатуры не должен пропасть.
  it('moves the focus to the cancel button', async () => {
    holdTransfer();
    const { input } = setup();

    // Не user.upload: он возвращает фокус полю уже после обработчика.
    await act(async () => {
      fireEvent.change(input, { target: { files: [mp3] } });
    });

    expect(document.activeElement).toBe(button('Отменить'));
  });

  it('cancels the transfer and accepts a new file at once', async () => {
    const transfer = holdTransfer();
    const { input, choose } = setup();
    await choose(mp3);

    await userEvent.click(button('Отменить')!);

    expect(transfer.signal.aborted).toBe(true);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input.disabled).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(confirmUpload).not.toHaveBeenCalled();

    await choose(mp3);

    expect(putFile).toHaveBeenCalledTimes(2);
    expect(percent()).toBe('0');
  });

  it('sends nothing when cancelled before the link arrives', async () => {
    let answer: () => void = () => {};
    vi.mocked(startUpload).mockReturnValue(
      new Promise((resolve) => {
        answer = () => resolve({ uploadId: 'u1', uploadUrl: 'http://s/a' });
      }),
    );
    const { choose } = setup();
    await choose(mp3);

    await userEvent.click(button('Отменить')!);
    await act(async () => answer());

    expect(putFile).not.toHaveBeenCalled();
    expect(confirmUpload).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['the transfer', () => vi.mocked(putFile).mockResolvedValueOnce(false)],
    [
      'the attempt',
      () => vi.mocked(confirmUpload).mockResolvedValueOnce({ error: 'Сбой' }),
    ],
  ])('repeats the upload after %s fails', async (_name, arrange) => {
    arrange();
    const { choose } = setup();
    await choose(mp3);

    await userEvent.click(button('Повторить')!);

    expect(startUpload).toHaveBeenCalledTimes(2);
    expect(putFile).toHaveBeenLastCalledWith(
      'http://storage/a',
      mp3,
      expect.anything(),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Повторить')).toBeNull();
  });

  // Файл уже в хранилище: гигабайт не передаётся заново.
  it.each([
    [
      'was unavailable',
      () =>
        vi
          .mocked(confirmUpload)
          .mockResolvedValueOnce({ error: 'Сбой', transient: true }),
    ],
    [
      'did not answer',
      () => vi.mocked(confirmUpload).mockRejectedValueOnce(new Error('down')),
    ],
  ])(
    'repeats only the confirmation when the service %s',
    async (_name, arrange) => {
      arrange();
      const { choose } = setup();
      await choose(mp3);

      await userEvent.click(button('Повторить')!);

      expect(confirmUpload).toHaveBeenCalledTimes(2);
      expect(confirmUpload).toHaveBeenLastCalledWith('m1', 'u1');
      expect(startUpload).toHaveBeenCalledTimes(1);
      expect(putFile).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('does not carry the upload over to another meeting', async () => {
    const transfer = holdTransfer();
    const state = { recording: null, maxSizeBytes: 100 };
    const { rerender } = render(
      <RecordingSection meetingId="m1" state={state} />,
    );
    const input = () => screen.getByLabelText<HTMLInputElement>('Файл записи');
    await userEvent.upload(input(), mp3);
    transfer.progress(40);

    rerender(<RecordingSection meetingId="m2" state={state} />);

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(input().disabled).toBe(false);
  });

  it('rejects an unsuitable file before the transfer', async () => {
    const { choose } = setup();

    await choose(new File(['x'], 'a.pdf', { type: 'application/pdf' }));

    expect(alertText()).toMatch(/формат/i);
    expect(startUpload).not.toHaveBeenCalled();
    expect(putFile).not.toHaveBeenCalled();
  });

  it('shows why the upload could not start and rereads the page', async () => {
    vi.mocked(startUpload).mockResolvedValue({ error: 'Уже есть запись' });
    const { input, choose } = setup();

    await choose(mp3);

    expect(alertText()).toContain('Уже есть запись');
    expect(putFile).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
    expect(input.disabled).toBe(false);
  });

  it('reports a transfer that failed', async () => {
    vi.mocked(putFile).mockResolvedValue(false);
    const { choose } = setup();

    await choose(mp3);

    expect(alertText()).toMatch(/передать файл/);
    expect(confirmUpload).not.toHaveBeenCalled();
  });

  it('shows why the upload was not confirmed', async () => {
    vi.mocked(confirmUpload).mockResolvedValue({ error: 'Ещё раз' });
    const { choose } = setup();

    await choose(mp3);

    expect(alertText()).toContain('Ещё раз');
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
    // Такой файл повторять бессмысленно.
    expect(button('Повторить')).toBeNull();

    await choose(mp3);

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
