import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Activity } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { deleteRecording } from './actions';
import { RecordingInfo } from './recording-info';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('./actions', () => ({ deleteRecording: vi.fn() }));

const recording = {
  id: 'r1',
  fileName: 'Планёрка.mp3',
  contentType: 'audio/mpeg',
  size: 1536,
  uploadedAt: '2026-06-10T12:00:00.000Z',
  playbackUrl: 'http://storage.test/play',
  downloadUrl: 'http://storage.test/download',
};

describe('RecordingInfo', () => {
  it('shows the name, the size and the upload date', () => {
    render(<RecordingInfo meetingId="m1" recording={recording} />);

    expect(screen.getByText('Планёрка.mp3')).toBeTruthy();
    expect(screen.getByText(/1,5\sКБ/)).toBeTruthy();
    const time = document.querySelector('time');
    expect(time?.dateTime).toBe(recording.uploadedAt);
    expect(time?.textContent).toContain('2026');
  });

  it('plays the recording and offers to download it', () => {
    render(<RecordingInfo meetingId="m1" recording={recording} />);

    expect(screen.getByLabelText('Плеер записи').getAttribute('src')).toBe(
      recording.playbackUrl,
    );
    expect(
      screen.getByRole('link', { name: 'Скачать' }).getAttribute('href'),
    ).toBe(recording.downloadUrl);
  });

  it('offers to delete it', () => {
    render(<RecordingInfo meetingId="m1" recording={recording} />);

    expect(screen.getByRole('button', { name: 'Удалить запись' })).toBeTruthy();
  });

  describe('after a refused deletion', () => {
    const newer = { ...recording, id: 'r2', fileName: 'Новая.mp3' };
    const notice = () => screen.queryByText('Запись заменили');

    async function refuseDeletion() {
      vi.mocked(deleteRecording).mockResolvedValue({ replaced: true });
      const page = (shown: typeof recording, mode: 'visible' | 'hidden') => (
        <Activity mode={mode}>
          <RecordingInfo meetingId="m1" recording={shown} />
        </Activity>
      );
      const { rerender } = render(page(recording, 'visible'));
      await userEvent.click(
        screen.getByRole('button', { name: 'Удалить запись' }),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Удалить' }));
      return (...args: Parameters<typeof page>) => rerender(page(...args));
    }

    // Объяснение говорит о новой записи, поэтому ждёт, пока её покажут.
    it('explains the replacement once the new recording is shown', async () => {
      const show = await refuseDeletion();
      expect(notice()).toBeNull();

      show(newer, 'visible');

      expect(screen.getByRole('alert').textContent).toContain(
        'Запись заменили',
      );
    });

    // Покинутая страница сохраняет состояние.
    it('forgets the explanation once the page is left', async () => {
      const show = await refuseDeletion();
      show(newer, 'visible');

      show(newer, 'hidden');
      show(newer, 'visible');

      expect(notice()).toBeNull();
    });
  });

  // Сервер не знает часового пояса браузера.
  it('leaves the date to the browser', () => {
    expect(
      renderToString(<RecordingInfo meetingId="m1" recording={recording} />),
    ).not.toContain('<time');
  });
});
