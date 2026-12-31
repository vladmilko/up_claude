# ui

Веб-приложение монорепозитория: Next.js 16 (App Router), React 19, Tailwind CSS 4, HeroUI 3.

Есть вход `/login`, регистрация `/register`, главная `/` со встречами пользователя и страница встречи `/meetings/[id]` (две последние — только после входа). С главной можно выйти из аккаунта.

Вход и регистрация обращаются к `backend` (`POST /auth/login`, `POST /auth/register`) из Server Actions и сохраняют токен в `httpOnly` cookie `access_token`. Адрес backend задаётся переменной `BACKEND_URL` (по умолчанию `http://localhost:3001`).

Без cookie `src/proxy.ts` перенаправляет с `/` и `/meetings/*` на `/login`; на `/login` ведёт и ответ `401` от `backend`. Главная берёт встречи из `GET /meetings` и показывает незавершённые и три последние прошедшие. Карточка ведёт на страницу встречи: она берёт `GET /meetings/:id` и на чужую или несуществующую встречу отвечает «Встреча не найдена».

На странице встречи загружается её запись. Браузер проверяет формат и размер (предел сообщает `backend`), Server Action получает подписанную ссылку, файл идёт `PUT`-запросом прямо в хранилище, после чего загрузка подтверждается. Загруженная запись показывается именем, размером и датой.

## Запуск

Требования к Node.js и общие команды описаны в [корневом CLAUDE.md](../../CLAUDE.md). Команды выполняются из корня репозитория:

```bash
npm install
npm run dev:ui
```

Приложение открывается на [http://localhost:3000](http://localhost:3000).

| Команда                    | Что делает                                      |
| -------------------------- | ----------------------------------------------- |
| `npm run dev:ui`           | dev-сервер                                      |
| `npm run build -w ui`      | production-сборка                               |
| `npm start -w ui`          | запуск собранного приложения                    |
| `npm run lint -w ui`       | ESLint                                          |
| `npm run typecheck -w ui`  | генерация типов маршрутов и проверка TypeScript |
| `npm test -w ui`           | unit-тесты                                      |
| `npm run test:cov -w ui`   | unit-тесты с порогом покрытия 100%              |
| `npm run test:e2e:browser` | сборка и браузерные e2e                         |

Тесты лежат рядом с кодом (`*.spec.ts(x)`) и не требуют запущенного `backend`.

## Браузерные e2e

Playwright Test (Chromium) в `e2e/`: настоящие `ui`, `backend`, база и хранилище. Нужны запущенные база с применёнными миграциями и хранилище, а также `apps/backend/.env`; браузер ставится один раз:

```bash
npx playwright install chromium
npm run test:e2e:browser
```

Серверы поднимаются из production-сборки на портах 3100 (`ui`) и 3101 (`backend`), поэтому `npm run dev` не мешает. `npm run test:e2e:browser -w ui` прогоняет тесты без сборки, на уже собранном коде. Пользователи с email на префикс прогона (их встречи и записи) после успешного прогона удаляются, после упавшего остаются для разбора. В `npm test` и git-хуки эти тесты не входят: на каждый pull request их запускает CI.

## Структура

```
src/app/
  layout.tsx    корневой layout: шрифты, выбор темы
  login/        страница входа: форма и Server Action
  register/     страница регистрации: форма и Server Action
  page.tsx      главная страница со встречами
  meetings/     страница встречи
  actions.ts    Server Action выхода
  *.tsx         карточка и время встречи, кнопки выхода и повтора
  globals.css   Tailwind, стили HeroUI, шрифты темы
src/components/ общие компоненты
src/lib/        сессия, запросы к backend, проверка файла записи
src/proxy.ts    защита главной и страницы встречи
e2e/            браузерные e2e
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
