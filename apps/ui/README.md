# ui

Веб-приложение монорепозитория: Next.js 16 (App Router), React 19, Tailwind CSS 4, HeroUI 3.

Есть вход `/login`, регистрация `/register` и главная `/` со встречами пользователя (только после входа). С главной можно выйти из аккаунта.

Вход и регистрация обращаются к `backend` (`POST /auth/login`, `POST /auth/register`) из Server Actions и сохраняют токен в `httpOnly` cookie `access_token`. Адрес backend задаётся переменной `BACKEND_URL` (по умолчанию `http://localhost:3001`).

Без cookie `src/proxy.ts` перенаправляет с `/` на `/login`; на `/login` ведёт и ответ `401` от `backend`. Главная берёт встречи из `GET /meetings` и показывает незавершённые и три последние прошедшие.

## Запуск

Требования к Node.js и общие команды описаны в [корневом CLAUDE.md](../../CLAUDE.md). Команды выполняются из корня репозитория:

```bash
npm install
npm run dev:ui
```

Приложение открывается на [http://localhost:3000](http://localhost:3000).

| Команда                   | Что делает                                      |
| ------------------------- | ----------------------------------------------- |
| `npm run dev:ui`          | dev-сервер                                      |
| `npm run build -w ui`     | production-сборка                               |
| `npm start -w ui`         | запуск собранного приложения                    |
| `npm run lint -w ui`      | ESLint                                          |
| `npm run typecheck -w ui` | генерация типов маршрутов и проверка TypeScript |
| `npm test -w ui`          | unit-тесты                                      |
| `npm run test:cov -w ui`  | unit-тесты с порогом покрытия 100%              |

Тесты лежат рядом с кодом (`*.spec.ts(x)`) и не требуют запущенного `backend`.

## Структура

```
src/app/
  layout.tsx    корневой layout: шрифты, выбор темы
  login/        страница входа: форма и Server Action
  register/     страница регистрации: форма и Server Action
  page.tsx      главная страница со встречами
  actions.ts    Server Action выхода
  *.tsx         карточка и время встречи, кнопки выхода и повтора
  globals.css   Tailwind, стили HeroUI, шрифты темы
src/components/ общие компоненты
src/lib/        сессия и запрос встреч
src/proxy.ts    защита главной страницы
public/         статические файлы
```

Алиас импортов: `@/*` указывает на `src/*`.

## Конфигурация Next.js

В `next.config.ts` включены:

- `cacheComponents` — данные по умолчанию динамические, кэширование задаётся явно директивой `use cache`;
- `partialPrefetching` — ссылки заранее загружают только общую статическую часть маршрута;
- `@tailwindcss/turbopack` — Tailwind подключён loader'ом Turbopack, без PostCSS.

## UI и темы

Компоненты берутся из [HeroUI v3](https://heroui.com) (`@heroui/react`). Порядок импортов в `globals.css` важен: сначала `tailwindcss`, затем `@heroui/styles`.

Тема следует системной. HeroUI переключает тёмную тему по атрибуту `data-theme`, поэтому `layout.tsx` выставляет его на `<html>` inline-скриптом до первой отрисовки.
