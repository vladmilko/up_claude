# backend

API монорепозитория: NestJS 12 (ESM), CQRS, Prisma 7 и PostgreSQL. По умолчанию слушает порт 3001.

## Запуск

Требования к Node.js и общие команды описаны в [корневом CLAUDE.md](../../CLAUDE.md). Команды выполняются из корня репозитория:

```bash
npm install
docker compose up -d
cp apps/backend/.env.example apps/backend/.env   # и задать JWT_SECRET
npm run db:deploy -w backend
npm run dev:backend
```

| Переменная     | Назначение                         |
| -------------- | ---------------------------------- |
| `DATABASE_URL` | строка подключения к PostgreSQL    |
| `JWT_SECRET`   | ключ подписи токенов (HS256)       |
| `PORT`         | порт приложения, по умолчанию 3001 |

## API

| Метод и путь          | Что делает                             | Ответы             |
| --------------------- | -------------------------------------- | ------------------ |
| `POST /auth/register` | создаёт пользователя и выдаёт JWT      | 201, 400, 409      |
| `POST /auth/login`    | проверяет email и пароль, выдаёт JWT   | 200, 400, 401      |
| `POST /meetings`      | создаёт встречу                        | 201, 400, 401      |
| `GET /meetings`       | встречи пользователя по времени начала | 200, 401           |
| `GET /meetings/:id`   | одна встреча; чужая даёт тот же 404    | 200, 400, 401, 404 |

- `/auth/*` возвращает `{ "accessToken": "..." }`. Токен живёт 1 час.
- `/meetings` требует заголовок `Authorization: Bearer <токен>`.
- Email приводится к нижнему регистру. Пароль при регистрации — от 8 до 128 символов.
- Тело `POST /meetings`: `title` (до 200 символов), `description` (необязательно, до 2000), `startsAt` и `endsAt` — ISO 8601 с часовым поясом, конец позже начала.

## Структура

```
src/
  auth/       регистрация, вход, пароли, JWT и JwtAuthGuard
  users/      создание и поиск пользователей
  meetings/   встречи пользователя
  prisma/     PrismaService
prisma/       схема и миграции
test/         e2e-тесты
```

`auth` не обращается к таблице пользователей напрямую: он отправляет `CreateUserCommand` и `FindUserByEmailQuery`, которые обрабатывает `users`. `FindUserByEmailQuery` возвращает хеш пароля, поэтому его результат нельзя отдавать клиенту.

## Тесты и проверки

```bash
npm test                    # unit
npm run test:cov -w backend # unit с порогом покрытия 100%
npm run test:e2e            # нужна запущенная база с миграциями
npm run lint -w backend
npm run typecheck -w backend
```
