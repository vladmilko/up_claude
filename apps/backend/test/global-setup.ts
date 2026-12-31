import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { PrismaPg } from '@prisma/adapter-pg';
import type { TestProject } from 'vitest/node';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createStorageClient } from './storage.js';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Префикс email всех пользователей, созданных этим прогоном. */
    emailPrefix: string;
  }
}

export default function setup(project: TestProject) {
  const emailPrefix = `e2e-${randomUUID()}-`;
  project.provide('emailPrefix', emailPrefix);

  // Вызывается после всех тестов. Если что-то упало, данные остаются для разбора.
  return async function teardown() {
    const { state } = project.vitest;
    const passed =
      state.getTestModules().every((module) => module.ok()) &&
      state.getUnhandledErrors().length === 0;
    if (!passed) return;

    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
    const storage = createStorageClient();
    try {
      // Объекты каскадом не удаляются: сначала они, пока известны ключи.
      const recordings = await prisma.recording.findMany({
        where: {
          meeting: { owner: { email: { startsWith: emailPrefix } } },
        },
      });
      for (const { objectKey } of recordings) {
        await storage.send(
          new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET || 'recordings',
            Key: objectKey,
          }),
        );
      }
      // Встречи и записи удаляются каскадно вместе с владельцем.
      await prisma.user.deleteMany({
        where: { email: { startsWith: emailPrefix } },
      });
    } finally {
      storage.destroy();
      await prisma.$disconnect();
    }
  };
}
