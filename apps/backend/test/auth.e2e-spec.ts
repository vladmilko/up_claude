import { createHmac, randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

const PASSWORD = 'Str0ng-Passw0rd!';

// Тесты не чистят базу, поэтому каждый берёт свой email.
const uniqueEmail = () => `e2e-${randomUUID()}@example.com`;

const decodePart = (part: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/** Проверяет подпись (HS256) и claims, возвращает payload. */
function verifyToken(token: unknown, email: string) {
  expect(token).toEqual(expect.any(String));
  const [header, payload, signature] = (token as string).split('.');

  expect(decodePart(header)).toMatchObject({ alg: 'HS256' });
  expect(signature).toBe(
    createHmac('sha256', process.env.JWT_SECRET!)
      .update(`${header}.${payload}`)
      .digest('base64url'),
  );

  const claims = decodePart(payload);
  expect(claims).toMatchObject({ sub: expect.any(String), email });
  expect(claims.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  expect(claims).not.toHaveProperty('password');
  expect(claims).not.toHaveProperty('passwordHash');

  return claims;
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  async function createApp() {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const nestApp =
      moduleFixture.createNestApplication<INestApplication<App>>();
    await nestApp.init();
    return nestApp;
  }

  const register = (body: object) =>
    request(app.getHttpServer()).post('/auth/register').send(body);

  const login = (body: object) =>
    request(app.getHttpServer()).post('/auth/login').send(body);

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  const invalidBodies: [string, object][] = [
    ['пустое тело', {}],
    ['нет email', { password: PASSWORD }],
    ['нет password', { email: 'user@example.com' }],
    ['некорректный email', { email: 'not-an-email', password: PASSWORD }],
    ['email не строка', { email: 123, password: PASSWORD }],
    ['password не строка', { email: 'user@example.com', password: 12345678 }],
    ['пустой password', { email: 'user@example.com', password: '' }],
  ];

  describe('POST /auth/register', () => {
    it('создаёт пользователя и возвращает JWT', async () => {
      const email = uniqueEmail();

      const res = await register({ email, password: PASSWORD }).expect(201);

      expect(res.body).toEqual({ accessToken: expect.any(String) });
      verifyToken(res.body.accessToken, email);
    });

    it('выдаёт разным пользователям разный sub', async () => {
      const first = uniqueEmail();
      const second = uniqueEmail();

      const a = await register({ email: first, password: PASSWORD }).expect(
        201,
      );
      const b = await register({ email: second, password: PASSWORD }).expect(
        201,
      );

      expect(verifyToken(a.body.accessToken, first).sub).not.toBe(
        verifyToken(b.body.accessToken, second).sub,
      );
    });

    it('отвечает 409, если email уже занят, и не меняет пароль', async () => {
      const email = uniqueEmail();
      await register({ email, password: PASSWORD }).expect(201);

      const res = await register({
        email,
        password: 'another-password',
      }).expect(409);

      expect(res.body).not.toHaveProperty('accessToken');
      await login({ email, password: PASSWORD }).expect(200);
      await login({ email, password: 'another-password' }).expect(401);
    });

    it('не различает регистр email', async () => {
      const email = uniqueEmail();
      await register({ email, password: PASSWORD }).expect(201);

      await register({
        email: email.toUpperCase(),
        password: PASSWORD,
      }).expect(409);
    });

    it('создаёт только одного пользователя при одновременных запросах', async () => {
      const body = { email: uniqueEmail(), password: PASSWORD };

      const responses = await Promise.all([register(body), register(body)]);

      expect(responses.map((res) => res.status).sort((a, b) => a - b)).toEqual([
        201, 409,
      ]);
    });

    it('отвечает 400 на пароль короче 8 символов', async () => {
      await register({ email: uniqueEmail(), password: 'short12' }).expect(400);
    });

    it.each(invalidBodies)('отвечает 400: %s', async (_name, body) => {
      await register(body).expect(400);
    });
  });

  describe('POST /auth/login', () => {
    const email = uniqueEmail();
    let userId: unknown;

    beforeAll(async () => {
      const res = await register({ email, password: PASSWORD }).expect(201);
      userId = verifyToken(res.body.accessToken, email).sub;
    });

    it('находит пользователя и возвращает его JWT', async () => {
      const res = await login({ email, password: PASSWORD }).expect(200);

      expect(res.body).toEqual({ accessToken: expect.any(String) });
      expect(verifyToken(res.body.accessToken, email).sub).toBe(userId);
    });

    it('принимает email в другом регистре', async () => {
      const res = await login({
        email: email.toUpperCase(),
        password: PASSWORD,
      }).expect(200);

      expect(verifyToken(res.body.accessToken, email).sub).toBe(userId);
    });

    it('отвечает 401 на неверный пароль', async () => {
      const res = await login({ email, password: 'wrong-password' }).expect(
        401,
      );

      expect(res.body).not.toHaveProperty('accessToken');
    });

    it('не создаёт пользователя, если его нет в базе', async () => {
      const unknown = { email: uniqueEmail(), password: PASSWORD };

      await login(unknown).expect(401);
      // Повторный вход всё так же неуспешен...
      await login(unknown).expect(401);
      // ...а email остался свободным для регистрации.
      await register(unknown).expect(201);
    });

    it('не выдаёт, существует ли email', async () => {
      const wrongPassword = await login({
        email,
        password: 'wrong-password',
      }).expect(401);
      const unknownEmail = await login({
        email: uniqueEmail(),
        password: PASSWORD,
      }).expect(401);

      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it.each(invalidBodies)('отвечает 400: %s', async (_name, body) => {
      await login(body).expect(400);
    });
  });

  describe('хранение пользователей', () => {
    it('пользователь остаётся в базе после перезапуска приложения', async () => {
      const body = { email: uniqueEmail(), password: PASSWORD };
      await register(body).expect(201);

      await app.close();
      app = await createApp();

      await login(body).expect(200);
    });
  });
});
