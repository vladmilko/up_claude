import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MeetingTime } from './meeting-time';

const props = {
  startsAt: '2026-06-10T11:00:00Z',
  endsAt: '2026-06-10T12:00:00Z',
};

describe('MeetingTime', () => {
  it('renders no time on the server', () => {
    expect(renderToString(<MeetingTime {...props} />)).not.toContain('<time');
  });

  it('renders the time range in the browser', () => {
    const { container } = render(<MeetingTime {...props} />);

    const time = container.querySelector('time');
    expect(time?.getAttribute('datetime')).toBe(props.startsAt);
    expect(time?.textContent).toContain('2026');
  });
});
