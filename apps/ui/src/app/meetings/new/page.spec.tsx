import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import NewMeetingPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ bfcacheId: '1' }),
}));
vi.mock('./actions', () => ({ createMeeting: vi.fn() }));

describe('NewMeetingPage', () => {
  it('shows the form with a way back', () => {
    render(<NewMeetingPage />);

    expect(screen.getByRole('heading', { name: 'Новая встреча' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'На главную' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Создать встречу' }),
    ).toBeTruthy();
  });
});
