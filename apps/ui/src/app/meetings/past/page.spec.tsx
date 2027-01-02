import { render, screen } from '@testing-library/react';
import { redirect } from 'next/navigation';
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMeetings } from '@/lib/meetings';
import { readToken } from '@/lib/session';
import PastMeetingsPage from './page';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('redirect');
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/meetings', () => ({ fetchMeetings: vi.fn() }));
vi.mock('@/lib/session', () => ({ readToken: vi.fn() }));

const meeting = (id: string) => ({
  id,
  title: `Встреча ${id}`,
  description: null,
  startsAt: '2026-06-10T11:00Z',
  endsAt: '2026-06-10T12:00Z',
});

// Vitest не рендерит async-компоненты: вызываем его и рендерим результат.
function page() {
  const element = PastMeetingsPage() as ReactElement<{
    children: ReactElement<object>;
    fallback: ReactNode;
  }>;
  const List = element.props.children.type as () => Promise<ReactElement>;
  return { load: List, fallback: element.props.fallback };
}

describe('PastMeetingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readToken).mockResolvedValue('abc');
  });

  it('shows a skeleton while loading', () => {
    render(page().fallback);

    expect(screen.getByRole('main', { name: 'Загрузка встреч' })).toBeTruthy();
  });

  it.each([
    ['there is no token', undefined],
    ['the token is rejected', 'abc'],
  ])('redirects to login when %s', async (_name, token) => {
    vi.mocked(readToken).mockResolvedValue(token);
    vi.mocked(fetchMeetings).mockResolvedValue('unauthorized');

    await expect(page().load()).rejects.toThrow('redirect');
    expect(redirect).toHaveBeenCalledWith('/login');
  });

  it('offers a retry when the backend is unavailable', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue('unavailable');

    render(await page().load());

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeTruthy();
  });

  it('lists every past meeting in the given order', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue({
      current: [],
      past: ['1', '2', '3', '4'].map(meeting),
    });

    render(await page().load());

    const links = screen.getAllByRole('link', { name: /^Встреча/ });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/meetings/1',
      '/meetings/2',
      '/meetings/3',
      '/meetings/4',
    ]);
  });

  it('says that there are no past meetings', async () => {
    vi.mocked(fetchMeetings).mockResolvedValue({ current: [], past: [] });

    render(await page().load());

    expect(screen.getByText('Прошедших встреч пока нет.')).toBeTruthy();
  });
});
