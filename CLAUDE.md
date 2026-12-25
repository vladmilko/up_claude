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
npm test               # unit-тесты (сейчас только backend)
npm run test:e2e
npm run format         # Prettier по всему репозиторию
npm run format:check
```

Один workspace: `npm run <script> -w ui|backend`.
Новая зависимость: `npm install <pkg> -w ui|backend`. Lock-файл один, в корне.

## Линтинг и форматирование

- Форматтер один: Prettier, конфиг в корне (`.prettierrc`). Отдельные конфиги в приложениях не заводить.
- Линтеры разные, это настройки по умолчанию от генераторов: в `ui` ESLint (`apps/ui/eslint.config.mjs`), в `backend` oxlint с type-aware правилами (`apps/backend/.oxlintrc.json`).

## Особенности

- `backend` — ESM: относительные импорты пишутся с расширением `.js`, вместо `__dirname` — `import.meta.dirname`, моки — `vi.fn()`.
- Порт backend задаётся переменной `PORT` (по умолчанию 3001).
- Перед работой с кодом приложения читать его инструкции: `apps/ui/AGENTS.md`, `apps/backend/AGENTS.md`. API Next.js и NestJS в этих версиях могут отличаться от привычных.
