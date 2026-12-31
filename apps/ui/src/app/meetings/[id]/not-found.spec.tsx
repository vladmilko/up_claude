import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MeetingNotFound from './not-found';

describe('MeetingNotFound', () => {
  it('says the meeting is not found and leads back home', () => {
    render(<MeetingNotFound />);

    expect(
      screen.getByRole('heading', { name: 'Встреча не найдена' }),
    ).toBeTruthy();
    const link = screen.getByRole('link', { name: 'На главную' });
    expect(link.getAttribute('href')).toBe('/');
  });
});
