// Сверяет переменные локального .env с .env.example и называет все недостающие
// сразу. Значения не печатает. Закомментированные в примере переменные
// необязательны; заданные в окружении (как в CI) считаются присутствующими.
// Запуск: node scripts/check-env.mjs [путь к .env] [путь к .env.example]
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

const backend = path.resolve(import.meta.dirname, '..');
const [
  localFile = path.join(backend, '.env'),
  exampleFile = path.join(backend, '.env.example'),
] = process.argv.slice(2);

const read = (file) => parseEnv(readFileSync(file, 'utf8'));
const local = existsSync(localFile) ? read(localFile) : {};

// Как у dotenv: окружение важнее файла. Пустое значение — всё равно что нет.
const missing = Object.keys(read(exampleFile)).filter(
  (name) => !(process.env[name] ?? local[name]),
);

if (missing.length > 0) {
  console.error(
    `Не заданы переменные окружения: ${missing.join(', ')}.\n` +
      'Добавьте их в apps/backend/.env по образцу apps/backend/.env.example.',
  );
  process.exitCode = 1;
}
