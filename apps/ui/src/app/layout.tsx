import type { Metadata } from 'next';
import { Geist_Mono, Onest, Unbounded } from 'next/font/google';
import './globals.css';

const onest = Onest({
  variable: '--font-onest',
  subsets: ['latin', 'cyrillic'],
});

const unbounded = Unbounded({
  variable: '--font-unbounded',
  subsets: ['latin', 'cyrillic'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Встречи',
  description: 'Ваши встречи в одном месте',
};

// HeroUI включает тёмную тему по атрибуту data-theme, а не по prefers-color-scheme.
// Скрипт выставляет его по системной теме до первой отрисовки.
const themeScript = `(function(){var q=window.matchMedia('(prefers-color-scheme: dark)');function a(){document.documentElement.setAttribute('data-theme',q.matches?'dark':'light')}a();q.addEventListener('change',a)})()`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="ru"
      className={`${onest.variable} ${unbounded.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
