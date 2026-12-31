import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = path.resolve(import.meta.dirname, '../scripts/check-env.mjs');

const EXAMPLE = `# Комментарий
DATABASE_URL="postgresql://localhost/example"
JWT_SECRET=
S3_ENDPOINT="http://localhost:8333"
# Необязательная, ниже значение по умолчанию.
# S3_BUCKET=recordings
`;

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'check-env-'));
  writeFileSync(path.join(directory, '.env.example'), EXAMPLE);
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

/** Запускает проверку; `local` — содержимое `.env`, без него файла нет. */
function check(local?: string, environment: Record<string, string> = {}) {
  const file = path.join(directory, '.env');
  if (local !== undefined) writeFileSync(file, local);
  return spawnSync(
    process.execPath,
    [SCRIPT, file, path.join(directory, '.env.example')],
    { encoding: 'utf8', env: environment },
  );
}

it('называет все недостающие переменные сразу и не печатает значения', () => {
  const { status, stderr } = check('DATABASE_URL=postgres://secret-value\n');

  expect(status).toBe(1);
  expect(stderr).toContain('JWT_SECRET');
  expect(stderr).toContain('S3_ENDPOINT');
  expect(stderr).not.toContain('DATABASE_URL');
  expect(stderr).not.toContain('secret-value');
});

it('молча проходит, когда заданы все обязательные, без необязательных', () => {
  const { status, stderr } = check(
    'DATABASE_URL=a\nJWT_SECRET=b\nS3_ENDPOINT=c\n',
  );

  expect(stderr).toBe('');
  expect(status).toBe(0);
});

it('засчитывает переменные окружения, даже когда файла .env нет', () => {
  const { status } = check(undefined, {
    DATABASE_URL: 'a',
    JWT_SECRET: 'b',
    S3_ENDPOINT: 'c',
  });

  expect(status).toBe(0);
});

it('считает пустое значение отсутствующим', () => {
  const { status, stderr } = check(
    'DATABASE_URL=a\nJWT_SECRET=\nS3_ENDPOINT=c\n',
  );

  expect(status).toBe(1);
  expect(stderr).toContain('JWT_SECRET');
});
