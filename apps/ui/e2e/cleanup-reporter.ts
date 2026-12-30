import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { FullResult, Reporter } from '@playwright/test/reporter';

/**
 * Удаляет пользователей прогона; встречи уходят каскадно вместе с ними.
 * Если что-то упало, данные остаются для разбора.
 */
export default class CleanupReporter implements Reporter {
  async onEnd({ status }: FullResult) {
    const prefix = process.env.E2E_EMAIL_PREFIX;
    // Префикс берётся из окружения и идёт в SQL: принимаем только свой формат,
    // чтобы не удалить чужие данные.
    if (status !== 'passed' || !/^e2e-[0-9a-f-]{36}-$/.test(prefix ?? '')) {
      return;
    }

    try {
      execFileSync(
        'npx',
        ['--no-install', 'prisma', 'db', 'execute', '--stdin'],
        {
          cwd: path.resolve(__dirname, '../../backend'),
          input: `DELETE FROM users WHERE email LIKE '${prefix}%';`,
          stdio: ['pipe', 'ignore', 'inherit'],
        },
      );
    } catch (error) {
      console.error('Не удалось удалить тестовые данные:', error);
      return { status: 'failed' as const };
    }
  }
}
