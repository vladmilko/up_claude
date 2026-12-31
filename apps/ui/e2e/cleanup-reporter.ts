import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { FullResult, Reporter } from '@playwright/test/reporter';

/**
 * Удаляет пользователей прогона, их встречи и записи в хранилище.
 * Если что-то упало, данные остаются для разбора.
 */
export default class CleanupReporter implements Reporter {
  async onEnd({ status }: FullResult) {
    const prefix = process.env.E2E_EMAIL_PREFIX;
    if (status !== 'passed' || !prefix) return;

    try {
      // Скрипт лежит в backend: там настройки базы и хранилища.
      execFileSync('node', ['test/cleanup-e2e.mjs', prefix], {
        cwd: path.resolve(__dirname, '../../backend'),
        stdio: ['ignore', 'ignore', 'inherit'],
      });
    } catch (error) {
      console.error('Не удалось удалить тестовые данные:', error);
      return { status: 'failed' as const };
    }
  }
}
