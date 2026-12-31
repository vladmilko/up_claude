# AGENTS.md

NestJS 12 API with CQRS, Prisma 7 and PostgreSQL. Setup, environment variables and endpoints are in `README.md`; monorepo-wide rules are in the root `CLAUDE.md`.

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter. Before adding a third-party library or writing your own, check the index for a first-party package.

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

## Architecture

`src/main.ts` creates the app and listens on `PORT` (3001 by default); `src/app.module.ts` is the root module.

- The app follows CQRS (`@nestjs/cqrs`): controllers dispatch to `CommandBus` (changes state) or `QueryBus` (read only), and logic lives in handlers under the module's `commands/` and `queries/`.
- `recordings` owns meeting recordings and the object storage (`RecordingStorage`); it checks meeting ownership with `GetMeetingQuery`. A row with `uploadedAt: null` is an unfinished upload, not a recording.
- `users` owns user records; `auth` reaches them only through `CreateUserCommand` and `FindUserByEmailQuery`. `FindUserByEmailQuery` returns the password hash, so never send its result to a client.
- Protect routes with `@UseGuards(JwtAuthGuard)` and read the user with `@CurrentUser()`; import `AuthModule` in the feature module. Passwords are hashed with `PasswordHasher` from `@nestjs/authentication`.
- Validate input with Zod schemas passed to `@Body({ schema })` or `@Param('id', { schema })`; `StandardSchemaValidationPipe` is registered globally in `AppModule` (https://docs.nestjs.com/application/validation.md).

## Database

The Prisma schema and migrations are in `prisma/`. The client is generated into `src/generated/prisma`: don't edit it, run `npm run db:generate` after changing the schema. Stay on Prisma 7, version 8 has a different CLI.

## Tests

Unit tests sit beside the code as `*.spec.ts` and need no database (`npm test`). E2e tests are in `test/` and need a running database with migrations applied and the storage from `compose.yaml` (`npm run test:e2e`). After a fully passed run, `test/global-setup.ts` deletes the users it created (their meetings and recordings go with them, storage objects included); after a failed run they stay. Take emails from `uniqueEmail()` so the cleanup finds them.

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.
