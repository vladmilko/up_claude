import { render, screen } from '@testing-library/react';
import { notFound, redirect } from 'next/navigation';
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMeeting } from '@/lib/meetings';
import { fetchRecording } from '@/lib/recordings';
import { readToken } from '@/lib/session';
import MeetingPage from './page';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('redirect');
  }),
  notFound: vi.fn(() => {
    throw new Error('not found');
  }),
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/lib/meetings', () => ({ fetchMeeting: vi.fn() }));
vi.mock('@/lib/recordings', () => ({ fetchRecording: vi.fn() }));
vi.mock('./actions', () => ({
  startUpload: vi.fn(),
  confirmUpload: vi.fn(),
  deleteRecording: vi.fn(),
}));
vi.mock('@/lib/session', () => ({ readToken: vi.fn() }));

const meeting = {
  id: '1',
  title: 'Планёрка',
  description: 'Итоги недели',
  startsAt: '2026-06-10T11:00Z',
  endsAt: '2026-06-10T12:00Z',
};

// Vitest не рендерит async-компоненты: вызываем его и рендерим результат.
function meetingPage() {
  const page = MeetingPage({
    params: Promise.resolve({ id: '1' }),
    searchParams: Promise.resolve({}),
  }) as ReactElement<{
    children: ReactElement<object>;
    fallback: ReactNode;
  }>;
  const { type, props } = page.props.children;
  const Meeting = type as (props: object) => Promise<ReactElement>;
  return { load: () => Meeting(props), fallback: page.props.fallback };
}

const backLink = () => screen.getByRole('link', { name: 'На главную' });

describe('MeetingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readToken).mockResolvedValue('abc');
    vi.mocked(fetchMeeting).mockResolvedValue(meeting);
    vi.mocked(fetchRecording).mockResolvedValue({
      recording: null,
      maxSizeBytes: 100,
    });
  });

  it('shows a skeleton while loading', () => {
    render(meetingPage().fallback);

    expect(screen.getByRole('main', { name: 'Загрузка встречи' })).toBeTruthy();
  });

  it('shows the meeting and a way back', async () => {
    render(await meetingPage().load());

    expect(fetchMeeting).toHaveBeenCalledWith('abc', '1');
    expect(screen.getByRole('heading', { name: 'Планёрка' })).toBeTruthy();
    expect(screen.getByText('Итоги недели')).toBeTruthy();
    expect(document.querySelector('time')?.dateTime).toBe(meeting.startsAt);
    expect(backLink().getAttribute('href')).toBe('/');
  });

  it('omits a missing description', async () => {
    vi.mocked(fetchMeeting).mockResolvedValue({
      ...meeting,
      description: null,
    });

    render(await meetingPage().load());

    expect(screen.getByRole('article').querySelectorAll('p')).toHaveLength(1);
  });

  it('redirects without a token', async () => {
    vi.mocked(readToken).mockResolvedValue(undefined);

    await expect(meetingPage().load()).rejects.toThrow('redirect');
    expect(redirect).toHaveBeenCalledWith('/login');
    expect(fetchMeeting).not.toHaveBeenCalled();
  });

  it('redirects when the token is rejected', async () => {
    vi.mocked(fetchMeeting).mockResolvedValue('unauthorized');

    await expect(meetingPage().load()).rejects.toThrow('redirect');
    expect(redirect).toHaveBeenCalledWith('/login');
  });

  it('reports a missing meeting', async () => {
    vi.mocked(fetchMeeting).mockResolvedValue('not-found');

    await expect(meetingPage().load()).rejects.toThrow('not found');
    expect(notFound).toHaveBeenCalled();
  });

  it('offers a retry when the backend is unavailable', async () => {
    vi.mocked(fetchMeeting).mockResolvedValue('unavailable');

    render(await meetingPage().load());

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeTruthy();
    expect(backLink()).toBeTruthy();
  });

  it('offers to upload a recording', async () => {
    render(await meetingPage().load());

    expect(fetchRecording).toHaveBeenCalledWith('abc', '1');
    expect(screen.getByLabelText('Файл записи')).toBeTruthy();
  });

  it('shows the uploaded recording instead of the upload', async () => {
    vi.mocked(fetchRecording).mockResolvedValue({
      recording: {
        id: 'r1',
        fileName: 'Планёрка.mp3',
        contentType: 'audio/mpeg',
        size: 5,
        uploadedAt: '2026-06-10T12:00:00.000Z',
        playbackUrl: 'http://storage.test/play',
        downloadUrl: 'http://storage.test/download',
      },
      maxSizeBytes: 100,
    });

    render(await meetingPage().load());

    expect(screen.getByText('Планёрка.mp3')).toBeTruthy();
    expect(screen.queryByLabelText('Файл записи')).toBeNull();
  });

  it('keeps the meeting when the recording cannot be loaded', async () => {
    vi.mocked(fetchRecording).mockResolvedValue('unavailable');

    render(await meetingPage().load());

    expect(screen.getByRole('heading', { name: 'Планёрка' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('запись');
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeTruthy();
  });

  it('redirects when the recording request is rejected', async () => {
    vi.mocked(fetchRecording).mockResolvedValue('unauthorized');

    await expect(meetingPage().load()).rejects.toThrow('redirect');
    expect(redirect).toHaveBeenCalledWith('/login');
  });
});
