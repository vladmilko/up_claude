# ui

Веб-приложение монорепозитория: Next.js 16 (App Router), React 19, Tailwind CSS 4, HeroUI 3.

Есть страница регистрации `/register`; на главной пока остаётся шаблон `create-next-app`.

Регистрация отправляет `POST /auth/register` на `backend` из Server Action и сохраняет токен в `httpOnly` cookie `access_token`. Адрес backend задаётся переменной `BACKEND_URL` (по умолчанию `http://localhost:3001`).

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

Тестов в `ui` пока нет.

## Структура

```
src/app/
  layout.tsx    корневой layout: шрифты, выбор темы
  register/     страница регистрации: форма и Server Action
  page.tsx      главная страница
  globals.css   Tailwind, стили HeroUI, шрифты темы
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
