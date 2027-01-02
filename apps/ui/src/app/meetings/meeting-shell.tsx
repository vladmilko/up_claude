import Link from 'next/link';
import type { ReactNode } from 'react';

export const SHELL_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col items-start gap-6 px-6 py-10';

/** Общая рамка внутренних страниц о встречах: с каждой можно вернуться. */
export function MeetingShell({ children }: { children: ReactNode }) {
  return (
    <main className={SHELL_CLASS}>
      <Link
        href="/"
        className="text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        <span aria-hidden>← </span>На главную
      </Link>
      {children}
    </main>
  );
}
