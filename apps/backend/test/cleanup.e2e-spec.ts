import { randomUUID } from 'node:crypto';
import {
  CreateBucketCommand,
  DeleteBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { INestApplicationContext } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { CleanupRecordingsCommand } from './../src/recordings/commands/cleanup-recordings.command.js';
import { RecordingStorage } from './../src/recordings/recording-storage.js';
import { createStorageClient } from './storage.js';
import { uniqueEmail } from './unique-email.js';

const HOUR_MS = 60 * 60 * 1000;

describe('Уборка записей (e2e)', () => {
  // Свой бакет: уборка удаляет всё, на что не ссылается база.
  const bucket = `cleanup-e2e-${randomUUID()}`;
  const client = createStorageClient();
  let app: INestApplicationContext;
  let prisma: PrismaService;

  const put = (key: string) =>
    client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: 'x' }));
  const exists = (key: string) =>
    client
      .send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
      .then(() => true)
      .catch((error: Error) => {
        if (error.name === 'NotFound') return false;
        throw error;
      });

  /** Своя встреча со строкой записи и объектом. */
  async function createRecording(ageHours: number, uploaded: boolean) {
    const createdAt = new Date(Date.now() - ageHours * HOUR_MS);
    const objectKey = `${randomUUID()}/${randomUUID()}`;
    const user = await prisma.user.create({
      data: { email: uniqueEmail(), passwordHash: 'x' },
    });
    const meeting = await prisma.meeting.create({
      data: {
        ownerId: user.id,
        title: 'Планёрка',
        startsAt: createdAt,
        endsAt: createdAt,
      },
    });
    const { id } = await prisma.recording.create({
      data: {
        meetingId: meeting.id,
        fileName: 'a.mp3',
        contentType: 'audio/mpeg',
        size: 1,
        objectKey,
        createdAt,
        uploadedAt: uploaded ? createdAt : null,
      },
    });
    await put(objectKey);
    return { id, objectKey };
  }

  const findRow = (id: string) =>
    prisma.recording.findUnique({ where: { id } });

  beforeAll(async () => {
    process.env.S3_BUCKET = bucket;
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = await moduleFixture.createNestApplication().init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    const storage = app.get(RecordingStorage);
    for await (const keys of storage.listKeys()) {
      for (const key of keys) await storage.delete(key);
    }
    await client.send(new DeleteBucketCommand({ Bucket: bucket }));
    client.destroy();
    await app.close();
  });

  it('удаляет брошенное и оставляет записи и идущие загрузки', async () => {
    const abandoned = await createRecording(25, false);
    const inProgress = await createRecording(23, false);
    const confirmed = await createRecording(48, true);
    const orphan = `${randomUUID()}/${randomUUID()}`;
    await put(orphan);

    const run = () =>
      app.get(CommandBus).execute(new CleanupRecordingsCommand());
    const result = await run();

    // В общей базе могут лежать и другие брошенные попытки.
    expect(result.attempts).toBeGreaterThanOrEqual(1);
    expect(result.objects).toBe(1);
    expect(await findRow(abandoned.id)).toBeNull();
    expect(await exists(abandoned.objectKey)).toBe(false);
    expect(await exists(orphan)).toBe(false);
    for (const kept of [inProgress, confirmed]) {
      expect(await findRow(kept.id)).not.toBeNull();
      expect(await exists(kept.objectKey)).toBe(true);
    }

    await expect(run()).resolves.toEqual({ attempts: 0, objects: 0 });
  });
});
