import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MeetingCard } from './meeting-card';

const meeting = {
  id: '1',
  title: 'Планёрка',
  description: 'Обсуждаем план',
  startsAt: '2026-06-10T11:00Z',
  endsAt: '2026-06-10T12:00Z',
};

describe('MeetingCard', () => {
  it('shows the description and no status by default', () => {
    render(<MeetingCard meeting={meeting} />);

    expect(screen.getByText('Обсуждаем план')).toBeTruthy();
    expect(screen.queryByText('Идёт сейчас')).toBeNull();
  });

  it('links to the meeting page', () => {
    render(<MeetingCard meeting={meeting} />);

    const link = screen.getByRole('link', { name: 'Планёрка' });
    expect(link.getAttribute('href')).toBe('/meetings/1');
  });
});
