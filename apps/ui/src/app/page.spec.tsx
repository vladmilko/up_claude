import { render, screen } from '@testing-library/react';
import { redirect } from 'next/navigation';
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMeetings } from '@/lib/meetings';
import { readToken } from '@/lib/session';
import HomePage from './page';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('redirect');
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/meetings', () => ({ fetchMeetings: vi.fn() }));
vi.mock('@/lib/session', () => ({
  readToken: vi.fn(),
  emailFromToken: () => 'a@b.ru',
}));
vi.mock('./actions', () => ({ logout: vi.fn() }));

const meeting = {
  id: '1',
  title: 'Планёрка',
  description: null,
  startsAt: '2026-06-10T11:00Z',
  endsAt: '2026-06-10T12:00Z',
};

// Vitest не рендерит async-компоненты: вызываем его и рендерим результат.
function dashboard() {
  const page = HomePage() as ReactElement<{
    children: ReactElement<object>;
    fallback: ReactNode;
  }>;
  const Dashboard = page.props.children.type as () => Promise<ReactElement>;
  return { load: Dashboard, fallback: page.props.fallback };
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readToken).mockResolvedValue('abc');
  });

  it('shows a skeleton while loading', () => {
    render(dashboard().fallback);

    expect(screen.getByRole('main', { name: 'Загрузка встреч' })).toBeTruthy();
  });

  it('redirects without a token', async () => {
    vi.mocked(readToken).mockResolvedValue(undefined);

    await expect(dashboard().load()).rejects.toThrow('redirect');
    expect(redirect).toHaveBeenCalledWith('/login');
    expect(fetchMeetings).not.toHaveBeenCalled();
  });

  it('redirects when the token is rejected', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue('unauthorized');

    await expect(dashboard().load()).rejects.toThrow('redirect');
    expect(redirect).toHaveBeenCalledWith('/login');
  });

  it('offers a retry when the backend is unavailable', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue('unavailable');

    render(await dashboard().load());

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeTruthy();
  });

  it('shows current and past meetings', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue({
      current: [{ ...meeting, isOngoing: true }],
      past: [{ ...meeting, id: '2', title: 'Демо' }],
    });

    render(await dashboard().load());

    expect(screen.getByText('a@b.ru')).toBeTruthy();
    expect(screen.getByText('Планёрка')).toBeTruthy();
    expect(screen.getByText('Идёт сейчас')).toBeTruthy();
    expect(screen.getByText('Демо')).toBeTruthy();
  });

  it('shows only three latest past meetings and links to all of them', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue({
      current: [],
      past: ['1', '2', '3', '4'].map((id) => ({
        ...meeting,
        id,
        title: `Встреча ${id}`,
      })),
    });

    render(await dashboard().load());

    expect(screen.getByText('Встреча 3')).toBeTruthy();
    expect(screen.queryByText('Встреча 4')).toBeNull();
    const all = screen.getByRole('link', { name: 'Все прошедшие встречи' });
    expect(all.getAttribute('href')).toBe('/meetings/past');
  });

  it('links to the new meeting form', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue({ current: [], past: [] });

    render(await dashboard().load());

    const create = screen.getByRole('link', { name: 'Создать встречу' });
    expect(create.getAttribute('href')).toBe('/meetings/new');
  });

  it('shows the empty state without the past section', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue({ current: [], past: [] });

    render(await dashboard().load());

    expect(screen.getByText('Запланированных встреч пока нет.')).toBeTruthy();
    expect(screen.queryByText('Последние прошедшие')).toBeNull();
  });
});
