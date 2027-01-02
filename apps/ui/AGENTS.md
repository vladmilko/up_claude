# AGENTS.md

Веб-приложение на Next.js 16 (App Router), React 19, Tailwind CSS 4 и HeroUI 3, порт 3000. Запуск и структура описаны в `README.md`, общие правила монорепозитория — в корневом `CLAUDE.md`. Код лежит в `src/`, алиас `@/*` указывает на `src/*`.

## Архитектура

- Своей базы и API у `ui` нет: все данные приходят из `backend`, адрес — `BACKEND_URL`.
- К `backend` обращается только серверный код: Server Actions и серверные компоненты.
- JWT лежит в `httpOnly` cookie, работа с ним — в `src/lib/session.ts`. Подпись `ui` не проверяет, это делает `backend`: на ответ `401` нужно уводить на `/login`.
- `src/proxy.ts` проверяет только наличие cookie и только на `/` и `/meetings/*`. Новую закрытую страницу нужно добавить в его `matcher`.

## Next.js

- Включён `cacheComponents`: некэшированные данные и request-time API (`cookies()`, `headers()`) читаются внутри `<Suspense>`, кэширование — через `use cache`.
- При навигации предыдущий маршрут скрывается через `<Activity>`, а не размонтируется: состояние компонентов сохраняется.
- Включён `partialPrefetching`: больше, чем статическую часть маршрута, заранее загружает только `<Link prefetch={true}>`.
- Для производительности React и Next.js есть skill `vercel-react-best-practices`.

## Стили и компоненты

- Компоненты берутся из `@heroui/react`. Это v3: API отличается от v2, `HeroUIProvider` не нужен. Документацию компонентов смотреть через skill `heroui-react`, а не по памяти.
- Порядок импортов в `globals.css` не менять: `tailwindcss`, затем `@heroui/styles`.
- Тёмная тема включается атрибутом `data-theme` (скрипт в `layout.tsx`), а не `prefers-color-scheme`. Цвета брать из токенов темы HeroUI (`bg-background`, `text-foreground` и т. п.): они переключаются вместе с темой. Исключение — фон `body` (`Canvas` в `globals.css`): это цвет холста браузера, без него axe неверно меряет контраст.
- Фокус после закрытия диалога на элемент вне него переносить функцией `focusWhenReachable` (`src/lib/focus-when-reachable.ts`); jsdom ошибку прямого `focus()` не воспроизводит, поэтому такой перенос проверять браузерным e2e.
- Tailwind подключён через `@tailwindcss/turbopack` в `next.config.ts`; `postcss.config` не добавлять.

## Проверки

Из корня: `npm run lint -w ui`, `npm run typecheck -w ui`, `npm run format:check`. Тесты: `npm run test:cov -w ui` (Vitest и React Testing Library, порог покрытия 100%). Они лежат рядом с кодом как `*.spec.ts(x)`. Async серверные компоненты Vitest не рендерит: их вызывают как функцию (пример — `src/app/page.spec.tsx`). Браузерные e2e — Playwright в `e2e/` (`npm run test:e2e:browser`); скрытые через `<Activity>` страницы остаются в DOM, поэтому искать элементы по роли, а не по тексту на всей странице: `page.getByText` в `e2e/` запрещает ESLint. Контраст и разметку в обеих темах проверяет axe: новую страницу или состояние интерфейса добавить в `e2e/a11y.spec.ts` (помощник `expectAccessible`).

## Проверка изменений UI

Любое изменение интерфейса (разметка, стили, тексты, поведение) обязательно проверяется до того, как задача считается завершённой:

1. **Визуальная проверка в браузере через Playwright MCP** (инструменты `mcp__playwright__*`). Запустить приложение и посмотреть, как работает само изменение: пройти затронутые сценарии, включая ошибки и крайние состояния, на мобильной и десктопной ширине, в светлой и тёмной темах. Приложение с тестовым пользователем и встречей поднимает `npm run preview:ui` из корня: команда работает, пока её не остановить, поэтому запускать в фоне; при остановке она удаляет данные. После `page.goto` и `page.reload` перед `setInputFiles` и другими действиями с формой дожидаться `page.waitForLoadState('networkidle')`: действия до гидратации теряются. Lint, typecheck и чтение кода эту проверку не заменяют.
2. **Проверка скиллом `ui-ux-pro-max`.** Вызвать скилл и сверить изменение с его правилами: доступность, контраст, интерактивные элементы, адаптивность, формы и обратная связь. Найденные проблемы исправить и проверить заново.

Задача завершена только после обеих проверок. Если какую-то из них выполнить не удалось, прямо сообщить об этом и не называть задачу завершённой.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
