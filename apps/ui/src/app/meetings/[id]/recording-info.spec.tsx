import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RecordingInfo } from './recording-info';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('./actions', () => ({ deleteRecording: vi.fn() }));

const recording = {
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

  // Сервер не знает часового пояса браузера.
  it('leaves the date to the browser', () => {
    expect(
      renderToString(<RecordingInfo meetingId="m1" recording={recording} />),
    ).not.toContain('<time');
  });
});
