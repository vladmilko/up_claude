// `npm run preview:ui`: приложение из сборки с тестовыми данными для визуальной
// проверки UI. Запускается самим Node, поэтому импорты здесь с расширением.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { request } from '@playwright/test';
import { createUserWithMeeting } from './api.ts';
import { API_PORT, API_URL, UI_PORT, UI_URL } from './urls.ts';

const START_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 10_000;
const backend = path.resolve(import.meta.dirname, '../../backend');
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const prefix = `e2e-${randomUUID()}-`;
process.env.E2E_EMAIL_PREFIX = prefix;

const answers = (url: string) =>
  fetch(url, { signal: AbortSignal.timeout(2000) }).then(
    () => true,
    () => false,
  );

// Иначе за свои серверы можно принять чужие, например от идущих e2e.
for (const url of [API_URL, UI_URL]) {
  if (await answers(url)) {
    console.error(
      `Порт уже занят: ${url}. Остановите то, что на нём работает.`,
    );
    process.exit(1);
  }
}

const stop = new AbortController();
const stopped = new Promise<void>((resolve) =>
  stop.signal.addEventListener('abort', () => resolve()),
);
// `on`, а не `once`: повторный сигнал не должен прерывать удаление данных.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => stop.abort());
}

function run(args: string[], cwd: string, env: Record<string, string>) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const exited = new Promise<void>((resolve) => child.on('exit', resolve));
  void exited.then(async () => {
    // Ctrl+C получают и серверы: даём своему обработчику сработать первым.
    await delay(500);
    if (stop.signal.aborted) return;
    console.error(`Сервер остановился сам: ${args.join(' ')}`);
    process.exitCode = 1;
    stop.abort();
  });
  return { child, exited };
}

const servers = [
  run(['dist/main.js'], backend, { PORT: String(API_PORT) }),
  run(
    [next, 'start', '--port', String(UI_PORT)],
    path.resolve(import.meta.dirname, '..'),
    { BACKEND_URL: API_URL },
  ),
];

async function prepare() {
  const deadline = Date.now() + START_TIMEOUT_MS;
  // Без токена backend отвечает 401: для готовности достаточно любого ответа.
  for (const url of [`${API_URL}/meetings`, `${UI_URL}/login`]) {
    while (!(await answers(url))) {
      if (Date.now() > deadline) throw new Error(`Нет ответа от ${url}`);
      await delay(300, undefined, { signal: stop.signal });
    }
  }

  const api = await request.newContext();
  const { email, password, meeting } = await createUserWithMeeting(api);
  await api.dispose();
  console.log(`
Приложение: ${UI_URL}/login
Email:      ${email}
Пароль:     ${password}
Встреча:    ${UI_URL}/meetings/${meeting.id}

Ctrl+C — остановить и удалить тестовые данные.
`);
}

const prepared = prepare().catch((error: unknown) => {
  if (stop.signal.aborted) return;
  console.error(error);
  process.exitCode = 1;
  stop.abort();
});

await stopped;
await prepared;

// Зависший сервер не должен оставить тестовые данные неудалёнными.
await Promise.all(
  servers.map(async ({ child, exited }) => {
    child.kill('SIGTERM');
    const kill = setTimeout(() => child.kill('SIGKILL'), STOP_TIMEOUT_MS);
    await exited;
    clearTimeout(kill);
  }),
);

// Отдельная группа процессов: повторный Ctrl+C не должен оборвать удаление.
const cleanup = spawn(process.execPath, ['test/cleanup-e2e.mjs', prefix], {
  cwd: backend,
  stdio: 'inherit',
  detached: true,
});
cleanup.on('exit', (code) => {
  if (code === 0) return console.log('Тестовые данные удалены.');
  console.error(
    `Данные не удалены. Повторить из apps/backend: node test/cleanup-e2e.mjs ${prefix}`,
  );
  process.exitCode = 1;
});
