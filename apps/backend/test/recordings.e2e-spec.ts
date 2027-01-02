import { randomUUID } from 'node:crypto';
import { HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { createStorageClient } from './storage.js';
import { uniqueEmail } from './unique-email.js';

const GIGABYTE = 1024 ** 3;

const file = (override: object = {}) => ({
  fileName: 'Планёрка.mp3',
  contentType: 'audio/mpeg',
  size: 5,
  ...override,
});

/** То же, что делает браузер: PUT по подписанной ссылке. */
const transfer = (url: string, body: string, contentType = 'audio/mpeg') =>
  fetch(url, {
    method: 'PUT',
    headers: { 'content-type': contentType, 'if-none-match': '*' },
    body,
  });

/** Кладёт объект в обход ссылки: так проверяется сама проверка backend. */
async function putDirectly(uploadUrl: string, body: string) {
  const [, bucket, ...key] = new URL(uploadUrl).pathname.split('/');
  await createStorageClient().send(
    new PutObjectCommand({ Bucket: bucket, Key: key.join('/'), Body: body }),
  );
}

/** Лежит ли объект, на который вела ссылка загрузки. */
function findObject(uploadUrl: string) {
  const [, bucket, ...key] = new URL(uploadUrl).pathname.split('/');
  return createStorageClient().send(
    new HeadObjectCommand({ Bucket: bucket, Key: key.join('/') }),
  );
}

describe('Recordings (e2e)', () => {
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());

  async function createUser() {
    const res = await http()
      .post('/auth/register')
      .send({ email: uniqueEmail(), password: 'Str0ng-Passw0rd!' })
      .expect(201);
    const auth = `Bearer ${res.body.accessToken as string}`;

    return {
      async createMeeting() {
        const created = await http()
          .post('/meetings')
          .set('Authorization', auth)
          .send({
            title: 'Планёрка',
            startsAt: '2027-01-10T10:00:00.000Z',
            endsAt: '2027-01-10T11:00:00.000Z',
          })
          .expect(201);
        return created.body.id as string;
      },
      start: (meetingId: string, body: object = file()) =>
        http()
          .post(`/meetings/${meetingId}/recording/uploads`)
          .set('Authorization', auth)
          .send(body),
      confirm: (meetingId: string, uploadId: string) =>
        http()
          .post(`/meetings/${meetingId}/recording/uploads/${uploadId}/confirm`)
          .set('Authorization', auth),
      get: (meetingId: string) =>
        http()
          .get(`/meetings/${meetingId}/recording`)
          .set('Authorization', auth),
      remove: (meetingId: string, recordingId: string) =>
        http()
          .delete(`/meetings/${meetingId}/recording`)
          .query({ recordingId })
          .set('Authorization', auth),
      removeUnnamed: (meetingId: string) =>
        http()
          .delete(`/meetings/${meetingId}/recording`)
          .set('Authorization', auth),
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

  it('загружает запись и отдаёт её имя, размер и дату', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();

    const started = await user.start(meetingId).expect(201);
    expect((await transfer(started.body.uploadUrl, '12345')).status).toBe(200);
    const confirmed = await user
      .confirm(meetingId, started.body.uploadId)
      .expect(200);

    const recording = {
      id: started.body.uploadId,
      fileName: 'Планёрка.mp3',
      contentType: 'audio/mpeg',
      size: 5,
      uploadedAt: expect.any(String),
    };
    expect(confirmed.body).toEqual(recording);
    const res = await user.get(meetingId).expect(200);
    expect(res.body).toEqual({
      recording: {
        ...recording,
        uploadedAt: confirmed.body.uploadedAt,
        playbackUrl: expect.any(String),
        downloadUrl: expect.any(String),
      },
      maxSizeBytes: GIGABYTE,
    });
  });

  it('по ссылкам запись проигрывается с любого места и скачивается под исходным именем', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    // Кавычки, скобки и апостроф не должны ломать заголовок с именем.
    const fileName = `Планёрка "итоги" (1)'.mp3`;
    const started = await user.start(meetingId, file({ fileName })).expect(201);
    await transfer(started.body.uploadUrl, '12345');
    await user.confirm(meetingId, started.body.uploadId).expect(200);

    const { recording } = (await user.get(meetingId).expect(200)).body;

    for (const url of [recording.playbackUrl, recording.downloadUrl]) {
      expect(new URL(url).searchParams.get('X-Amz-Expires')).toBe('14400');
    }
    const played = await fetch(recording.playbackUrl);
    expect(played.status).toBe(200);
    expect(played.headers.get('content-type')).toBe('audio/mpeg');
    expect(played.headers.get('content-disposition')).toBeNull();
    expect(await played.text()).toBe('12345');
    // Перемотка: плеер запрашивает файл кусками.
    const part = await fetch(recording.playbackUrl, {
      headers: { range: 'bytes=2-3' },
    });
    expect(part.status).toBe(206);
    expect(await part.text()).toBe('34');

    const downloaded = await fetch(recording.downloadUrl);
    const disposition = downloaded.headers.get('content-disposition')!;
    expect(disposition).toMatch(/^attachment; filename\*=UTF-8''[\w%.!~-]+$/);
    expect(decodeURIComponent(disposition.split("''")[1])).toBe(fileName);
    expect(await downloaded.text()).toBe('12345');
  });

  it('не показывает незавершённую загрузку', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);
    await transfer(started.body.uploadUrl, '12345');

    const res = await user.get(meetingId).expect(200);

    expect(res.body.recording).toBeNull();
  });

  it.each<[string, string]>([
    ['audio/mpeg', 'a.mp3'],
    ['audio/x-m4a', 'a.m4a'],
    ['audio/wav', 'a.wav'],
    ['audio/ogg', 'a.ogg'],
    ['video/mp4', 'a.mp4'],
    ['video/webm', 'a.webm'],
  ])('принимает %s', async (contentType, fileName) => {
    const user = await createUser();
    const meetingId = await user.createMeeting();

    await user
      .start(meetingId, file({ contentType, fileName, size: GIGABYTE }))
      .expect(201);
  });

  it.each<[string, object]>([
    ['чужой формат', { contentType: 'application/pdf' }],
    ['размер больше лимита', { size: GIGABYTE + 1 }],
    ['пустой файл', { size: 0 }],
    ['дробный размер', { size: 1.5 }],
    ['нет имени', { fileName: '' }],
  ])('отклоняет до передачи: %s', async (_name, override) => {
    const user = await createUser();
    const meetingId = await user.createMeeting();

    await user.start(meetingId, file(override)).expect(400);
  });

  it('хранилище не принимает объект больше заявленного размера', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);

    const res = await transfer(started.body.uploadUrl, '123456789');

    expect(res.status).toBe(403);
    await user.confirm(meetingId, started.body.uploadId).expect(409);
  });

  it('по старой ссылке подтверждённую запись не переписать', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);
    await transfer(started.body.uploadUrl, '12345');
    await user.confirm(meetingId, started.body.uploadId).expect(200);

    // Тот же тип и размер: различить может только условие на занятый ключ.
    const res = await transfer(started.body.uploadUrl, '54321');

    expect(res.status).toBe(412);
    // Без заголовка, который защищает объект, подпись не сходится.
    const bare = await fetch(started.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'audio/mpeg' },
      body: '54321',
    });
    expect(bare.status).toBe(403);
    const { recording } = (await user.get(meetingId).expect(200)).body;
    expect(await (await fetch(recording.playbackUrl)).text()).toBe('12345');
  });

  it('хранилище не принимает PUT по ссылке без If-None-Match', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);

    const res = await fetch(started.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'audio/mpeg' },
      body: '12345',
    });

    expect(res.status).toBe(403);
    await user.confirm(meetingId, started.body.uploadId).expect(409);
  });

  it('не подтверждает объект другого размера и удаляет его', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);
    await putDirectly(started.body.uploadUrl, '123456789');

    const wrong = await user
      .confirm(meetingId, started.body.uploadId)
      .expect(409);
    const again = await user
      .confirm(meetingId, started.body.uploadId)
      .expect(409);

    expect(wrong.body.message).toBe('Uploaded file size does not match');
    expect(again.body.message).toBe('File has not been uploaded');
    const res = await user.get(meetingId).expect(200);
    expect(res.body.recording).toBeNull();
  });

  it('новая попытка вытесняет старую и удаляет её объект', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const first = await user.start(meetingId).expect(201);
    await transfer(first.body.uploadUrl, '12345');

    const second = await user.start(meetingId).expect(201);

    await user.confirm(meetingId, first.body.uploadId).expect(404);
    // Старый объект удалён: скачать его по ключу больше нельзя.
    await expect(findObject(first.body.uploadUrl)).rejects.toMatchObject({
      name: 'NotFound',
    });

    await transfer(second.body.uploadUrl, '12345');
    await user.confirm(meetingId, second.body.uploadId).expect(200);
  });

  it('при загруженной записи новая загрузка даёт конфликт', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);
    await transfer(started.body.uploadUrl, '12345');
    await user.confirm(meetingId, started.body.uploadId).expect(200);

    await user.start(meetingId).expect(409);
  });

  it('удаляет запись вместе с объектом и принимает новую загрузку', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);
    await transfer(started.body.uploadUrl, '12345');
    await user.confirm(meetingId, started.body.uploadId).expect(200);

    await user.remove(meetingId, started.body.uploadId).expect(204);

    const res = await user.get(meetingId).expect(200);
    expect(res.body.recording).toBeNull();
    await expect(findObject(started.body.uploadUrl)).rejects.toMatchObject({
      name: 'NotFound',
    });
    // Повтор, ответ на который потерялся.
    await user.remove(meetingId, started.body.uploadId).expect(204);
    await user.start(meetingId).expect(201);
  });

  it('удаление с идентификатором прежней записи не трогает новую', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const first = await user.start(meetingId).expect(201);
    await transfer(first.body.uploadUrl, '12345');
    await user.confirm(meetingId, first.body.uploadId).expect(200);
    await user.remove(meetingId, first.body.uploadId).expect(204);
    const second = await user.start(meetingId).expect(201);
    await transfer(second.body.uploadUrl, '12345');
    await user.confirm(meetingId, second.body.uploadId).expect(200);

    const res = await user.remove(meetingId, first.body.uploadId).expect(409);

    expect(res.body.message).toBe('Recording has been replaced');
    const { body } = await user.get(meetingId).expect(200);
    expect(body.recording.id).toBe(second.body.uploadId);
    await expect(findObject(second.body.uploadUrl)).resolves.toMatchObject({
      ContentLength: 5,
    });
  });

  it('не удаляет запись, которую не назвали', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();

    await user.removeUnnamed(meetingId).expect(400);
    await user.remove(meetingId, 'latest').expect(400);
  });

  it('удаление не трогает незавершённую загрузку', async () => {
    const user = await createUser();
    const meetingId = await user.createMeeting();
    const started = await user.start(meetingId).expect(201);
    await transfer(started.body.uploadUrl, '12345');

    await user.remove(meetingId, started.body.uploadId).expect(204);

    await user.confirm(meetingId, started.body.uploadId).expect(200);
  });

  it('чужая встреча даёт тот же 404, что и несуществующая', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const meetingId = await owner.createMeeting();
    const started = await owner.start(meetingId).expect(201);
    await transfer(started.body.uploadUrl, '12345');
    await owner.confirm(meetingId, started.body.uploadId).expect(200);

    for (const id of [meetingId, randomUUID()]) {
      for (const res of [
        await stranger.start(id),
        await stranger.confirm(id, started.body.uploadId),
        await stranger.get(id),
        await stranger.remove(id, started.body.uploadId),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body.message).toBe('Meeting not found');
      }
    }
    const res = await owner.get(meetingId).expect(200);
    expect(res.body.recording).not.toBeNull();
  });

  it('без токена отвечает 401', async () => {
    const base = `/meetings/${randomUUID()}/recording`;

    await http().get(base).expect(401);
    await http().delete(`${base}?recordingId=${randomUUID()}`).expect(401);
    await http().post(`${base}/uploads`).send(file()).expect(401);
    await http().post(`${base}/uploads/${randomUUID()}/confirm`).expect(401);
  });
});
