import { createHmac, randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { uniqueEmail } from './unique-email.js';

const meetingBody = (override: object = {}) => ({
  title: 'Планёрка',
  description: 'Итоги недели',
  startsAt: '2027-01-10T10:00:00.000Z',
  endsAt: '2027-01-10T11:00:00.000Z',
  ...override,
});

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

function signToken(expiresInSeconds: number, secret: string) {
  const now = Math.floor(Date.now() / 1000);
  const data = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    sub: randomUUID(),
    email: 'user@example.com',
    iat: now - 60,
    exp: now + expiresInSeconds,
  })}`;
  const signature = createHmac('sha256', secret)
    .update(data)
    .digest('base64url');
  return `${data}.${signature}`;
}

describe('Meetings (e2e)', () => {
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());

  // База общая для всех тестов, поэтому каждый берёт нового пользователя.
  async function createUser() {
    const res = await http()
      .post('/auth/register')
      .send({
        email: uniqueEmail(),
        password: 'Str0ng-Passw0rd!',
      })
      .expect(201);
    const auth = `Bearer ${res.body.accessToken as string}`;

    return {
      create: (body: object) =>
        http().post('/meetings').set('Authorization', auth).send(body),
      list: () => http().get('/meetings').set('Authorization', auth),
      get: (id: string) =>
        http().get(`/meetings/${id}`).set('Authorization', auth),
    };
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('без авторизации', () => {
    const routes = [
      ['post', '/meetings'],
      ['get', '/meetings'],
      ['get', `/meetings/${randomUUID()}`],
    ] as const;

    const headers: [string, () => string | undefined][] = [
      ['нет заголовка', () => undefined],
      ['не JWT', () => 'Bearer garbage'],
      ['другая схема', () => 'Basic dXNlcjpwYXNz'],
      [
        'чужая подпись',
        () => `Bearer ${signToken(3600, 'wrong-secret-wrong-secret')}`,
      ],
      [
        'истёкший токен',
        () => `Bearer ${signToken(-10, process.env.JWT_SECRET!)}`,
      ],
    ];

    describe.each(routes)('%s %s', (method, path) => {
      it.each(headers)('отвечает 401: %s', async (_name, header) => {
        const req = http()[method](path);
        const value = header();
        if (value) req.set('Authorization', value);

        await req.expect(401);
      });
    });
  });

  describe('POST /meetings', () => {
    it('создаёт встречу и возвращает её', async () => {
      const user = await createUser();

      const res = await user.create(meetingBody()).expect(201);

      expect(res.body).toEqual({ id: expect.any(String), ...meetingBody() });
    });

    it('без description сохраняет null', async () => {
      const user = await createUser();

      const res = await user
        .create(meetingBody({ description: undefined }))
        .expect(201);

      expect(res.body.description).toBeNull();
    });

    it.each<[string, object]>([
      ['нет title', { title: undefined }],
      ['нет startsAt', { startsAt: undefined }],
      ['некорректная дата', { startsAt: 'завтра' }],
      ['endsAt раньше startsAt', { endsAt: '2027-01-10T09:00:00.000Z' }],
    ])('отвечает 400 и ничего не создаёт: %s', async (_name, override) => {
      const user = await createUser();

      await user.create(meetingBody(override)).expect(400);

      const res = await user.list().expect(200);
      expect(res.body).toEqual([]);
    });
  });

  describe('GET /meetings', () => {
    it('возвращает пустой список новому пользователю', async () => {
      const user = await createUser();

      const res = await user.list().expect(200);

      expect(res.body).toEqual([]);
    });

    it('возвращает встречи по возрастанию startsAt', async () => {
      const user = await createUser();
      const later = await user
        .create(
          meetingBody({
            startsAt: '2027-02-01T10:00:00.000Z',
            endsAt: '2027-02-01T11:00:00.000Z',
          }),
        )
        .expect(201);
      const earlier = await user.create(meetingBody()).expect(201);

      const res = await user.list().expect(200);

      expect(res.body).toEqual([earlier.body, later.body]);
    });

    it('не показывает чужие встречи', async () => {
      const owner = await createUser();
      const stranger = await createUser();
      await owner.create(meetingBody()).expect(201);

      const res = await stranger.list().expect(200);

      expect(res.body).toEqual([]);
    });
  });

  describe('GET /meetings/:id', () => {
    it('возвращает встречу по идентификатору', async () => {
      const user = await createUser();
      const created = await user.create(meetingBody()).expect(201);

      const res = await user.get(created.body.id).expect(200);

      expect(res.body).toEqual(created.body);
    });

    it('отвечает 404, если встречи нет', async () => {
      const user = await createUser();

      const res = await user.get(randomUUID()).expect(404);

      // Отличает «нет встречи» от «нет маршрута».
      expect(res.body.message).toBe('Meeting not found');
    });

    it('отвечает 404 на чужую встречу, как на несуществующую', async () => {
      const owner = await createUser();
      const stranger = await createUser();
      const created = await owner.create(meetingBody()).expect(201);

      const res = await stranger.get(created.body.id).expect(404);

      expect(res.body.message).toBe('Meeting not found');
    });

    it('отвечает 400, если id не UUID', async () => {
      const user = await createUser();

      await user.get('42').expect(400);
    });
  });
});
