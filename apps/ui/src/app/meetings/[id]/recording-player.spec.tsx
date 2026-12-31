import { fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RecordingPlayer } from './recording-player';

const src = 'http://storage.test/recordings/key?signature=1';
const player = () => screen.queryByLabelText<HTMLMediaElement>('Плеер записи');

describe('RecordingPlayer', () => {
  it.each([
    ['audio/mpeg', 'AUDIO'],
    ['application/ogg', 'AUDIO'],
    ['video/webm', 'VIDEO'],
  ])('plays %s with the browser controls', (contentType, tag) => {
    render(<RecordingPlayer src={src} contentType={contentType} />);

    expect(player()?.tagName).toBe(tag);
    expect(player()?.getAttribute('src')).toBe(src);
    expect(player()?.controls).toBe(true);
  });

  // Ошибка до гидратации потерялась бы: React её уже не увидит.
  it('leaves the player to the browser', () => {
    expect(
      renderToString(<RecordingPlayer src={src} contentType="audio/mpeg" />),
    ).not.toContain('<audio');
  });

  it('suggests downloading a recording the browser cannot play', () => {
    render(<RecordingPlayer src={src} contentType="video/mp4" />);

    fireEvent.error(player()!);

    expect(player()).toBeNull();
    const alert = screen.getByRole('alert').textContent;
    expect(alert).toContain('Браузер не может проиграть эту запись');
    expect(alert).toContain('Скачайте');
  });

  it('tries again with a new link', () => {
    const { rerender } = render(
      <RecordingPlayer src={src} contentType="audio/mpeg" />,
    );
    fireEvent.error(player()!);

    rerender(<RecordingPlayer src={`${src}2`} contentType="audio/mpeg" />);

    expect(player()?.getAttribute('src')).toBe(`${src}2`);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  // Next.js не размонтирует покинутую страницу, а скрывает её.
  it('stops playing when the page is hidden', () => {
    const pause = vi
      .spyOn(HTMLMediaElement.prototype, 'pause')
      .mockImplementation(() => {});
    const page = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <RecordingPlayer src={src} contentType="audio/mpeg" />
      </Activity>
    );
    const { rerender } = render(page('visible'));
    expect(pause).not.toHaveBeenCalled();

    rerender(page('hidden'));

    expect(pause).toHaveBeenCalled();
  });
});
