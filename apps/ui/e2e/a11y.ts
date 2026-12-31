import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Проверяет текущее состояние страницы axe в светлой и тёмной темах. */
export async function expectAccessible(page: Page, state: string) {
  // Иначе axe может измерить цвет в середине перехода или появления.
  const still = await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; }',
  });
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

    const { violations } = await new AxeBuilder({ page })
      .withTags(WCAG_AA)
      // Служебный объявитель React Aria: его разметкой мы не управляем.
      .exclude('[data-live-announcer]')
      .analyze();
    expect
      .soft(
        violations.flatMap(({ id, nodes }) =>
          nodes.map(
            (node) => `${id}: ${node.target.join(' ')}\n${node.failureSummary}`,
          ),
        ),
        `${state}, тема ${theme}`,
      )
      .toEqual([]);
  }
  await still.evaluate((style) => (style as HTMLStyleElement).remove());
}
