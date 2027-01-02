# CLAUDE.md

npm-монорепозиторий (workspaces) из двух приложений на TypeScript.

| Workspace | Путь           | Стек                                              | Порт |
| --------- | -------------- | ------------------------------------------------- | ---- |
| `ui`      | `apps/ui`      | Next.js 16 (App Router), React 19, Tailwind CSS 4 | 3000 |
| `backend` | `apps/backend` | NestJS 12 (ESM), Vitest                           | 3001 |

Общих пакетов (`packages/*`) пока нет.

## Требования

Node.js `^22.22.3 || ^24.15.0 || >=26` (см. `.nvmrc`). Это требование `@nestjs/schematics` (команды `nest g`).

## Команды (из корня)

```bash
npm install            # зависимости всех workspaces
npm run dev            # ui и backend в watch-режиме
npm run dev:ui
npm run dev:backend
npm run build
npm start              # production-запуск, сначала нужен build
npm run lint
npm run typecheck
npm test               # unit-тесты ui и backend
npm run test:cov       # unit-тесты с проверкой покрытия 100%
npm run test:e2e
npm run test:e2e:browser  # сборка и браузерные e2e (Playwright), см. apps/ui/README.md
npm run preview:ui     # приложение с тестовыми данными для визуальной проверки UI
npm run format         # Prettier по всему репозиторию
npm run format:check
```

Один workspace: `npm run <script> -w ui|backend`.
Новая зависимость: `npm install <pkg> -w ui|backend`. Lock-файл один, в корне.

## Git-хуки

Husky: `.husky/pre-commit` перед каждым коммитом запускает lint-staged (линтер только по staged-файлам, конфиги `apps/*/.lintstagedrc.*`; при staged `.ts`/`.tsx` в `src`, `test` (или `scripts` у backend) приложения — ещё и его unit-тесты с покрытием 100%), `npm test` и `npm run test:e2e`. Хуки подключаются сами при `npm install` (скрипт `prepare`). `.husky/pre-push` перед push проверяет весь репозиторий: `lint` и `typecheck`. Остальное проверяет CI. Для коммита нужны запущенные база с применёнными миграциями и хранилище (`docker compose up -d`): на них идут e2e.

## CI

`.github/workflows/ci.yml` на каждый pull request прогоняет `format:check`, `lint`, `typecheck`, `test:cov`, `test:e2e` и `test:e2e:browser` (вместе со сборкой) на своих базе PostgreSQL и хранилище. Если PR меняет только `*.md`, `docs/`, `.claude/`, `.agents/`, `.mcp.json` и `skills-lock.json`, выполняется один `format:check`, остальные шаги пропускаются (список исключений — в `ci.yml`). Браузерные e2e локально хуками не запускаются. В `main` можно слить только PR с успешной проверкой `checks` (это действует и на администраторов), прямой push в `main` отклоняется. Ветка PR перед слиянием должна быть актуальной относительно `main` (`strict: true` в защите ветки): если она отстала (например, влит другой PR), обновить ветку (`gh pr update-branch <номер>`) и дождаться повторного `checks`. Так объединённый код проверяется до слияния, поэтому на `push` в `main` CI не запускается.

## Линтинг и форматирование

- Форматтер один: Prettier, конфиг в корне (`.prettierrc`). Отдельные конфиги в приложениях не заводить.
- Линтеры разные, это настройки по умолчанию от генераторов: в `ui` ESLint (`apps/ui/eslint.config.mjs`), в `backend` oxlint с type-aware правилами (`apps/backend/.oxlintrc.json`).

## База данных

PostgreSQL из `compose.yaml` (порт 5433), ORM — Prisma 7 (не обновлять до 8 без миграции: там другой CLI). Схема и миграции: `apps/backend/prisma/`.

```bash
docker compose up -d
cp apps/backend/.env.example apps/backend/.env   # и задать JWT_SECRET
npm run db:deploy -w backend                     # применить миграции
npm run db:migrate -w backend                    # новая миграция после правки схемы
npm run db:generate -w backend                   # перегенерировать клиент после правки схемы
```

e2e-тесты backend требуют запущенных базы и хранилища.

## Хранилище записей

SeaweedFS из `compose.yaml` (S3 API на порту 8333), бакет `recordings` создаётся при запуске. Браузер передаёт файлы прямо в хранилище по подписанным ссылкам (`docs/adr/0001-direct-recording-transfer.md`), поэтому `S3_ENDPOINT` должен быть доступен из браузера, а адрес `ui` — входить в CORS (`STORAGE_ALLOWED_ORIGINS` для `docker compose`, по умолчанию `localhost:3000` и `localhost:3100`). Переменные — в `apps/backend/.env.example`.

`npm run dev`, `dev:backend`, `preview:ui`, `test:e2e` и `test:e2e:browser` из корня сначала сверяют `apps/backend/.env` с `.env.example` (`npm run check-env`) и называют все недостающие переменные. Необязательную переменную держать в примере закомментированной, иначе проверка потребует её у всех. Новую обязательную добавить и в `env` в `.github/workflows/ci.yml`.

## CQRS

backend построен на `@nestjs/cqrs`. Контроллер не содержит бизнес-логики и обращается к `CommandBus` (изменение состояния) или `QueryBus` (только чтение). Команды и запросы лежат в `commands/` и `queries/` модуля рядом с обработчиками и их unit-тестами.

Модули: `auth` (пароли, проверки, токены), `users` (создание и поиск пользователей), `meetings`, `recordings` (записи встреч, владение проверяет запросом `GetMeetingQuery`), `prisma`. `auth` обращается к `users` только через `CommandBus` и `QueryBus`.

## Особенности

- `backend` — ESM: относительные импорты пишутся с расширением `.js`, вместо `__dirname` — `import.meta.dirname`, моки — `vi.fn()`.
- Порт backend задаётся переменной `PORT` (по умолчанию 3001).
- Перед работой с кодом приложения читать его инструкции: `apps/ui/AGENTS.md`, `apps/backend/AGENTS.md`. API Next.js и NestJS в этих версиях могут отличаться от привычных.

## Agent skills

### Issue tracker

Задачи и спеки ведутся в GitHub Issues репозитория `vladmilko/up_claude`, работа через `gh`. После выполнения тикета отмечать проверенные критерии приёмки в самом issue. См. `docs/agents/issue-tracker.md`.

### Triage labels

Метки по умолчанию: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. См. `docs/agents/triage-labels.md`.

### Domain docs

Один контекст: `GLOSSARY.md` и `docs/adr/` в корне репозитория. См. `docs/agents/domain.md`.
