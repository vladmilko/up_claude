import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import RootLayout from './layout';

vi.mock('next/font/google', () => {
  const font = () => ({ variable: 'font' });
  return { Geist_Mono: font, Onest: font, Unbounded: font };
});

describe('RootLayout', () => {
  it('wraps the page in a Russian document with the theme script', () => {
    const html = renderToStaticMarkup(
      <RootLayout params={Promise.resolve({})}>content</RootLayout>,
    );

    expect(html).toContain('<html lang="ru"');
    expect(html).toContain('data-theme');
    expect(html).toContain('content</body>');
  });
});
