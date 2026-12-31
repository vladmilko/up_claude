// Убирает данные браузерных e2e: пользователей с префиксом email и записи их
// встреч. Запуск из apps/backend: node test/cleanup-e2e.mjs <префикс>
import 'dotenv/config';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import pg from 'pg';

const prefix = process.argv[2] ?? '';
// Принимаем только свой формат, чтобы не удалить чужие данные.
if (!/^e2e-[0-9a-f-]{36}-$/.test(prefix)) {
  throw new Error(`Unexpected email prefix: ${prefix}`);
}

const database = new pg.Client({ connectionString: process.env.DATABASE_URL });
const storage = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION || 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
});

await database.connect();
try {
  // Объекты каскадом не удаляются: сначала они, пока известны ключи.
  const { rows } = await database.query(
    `SELECT object_key FROM recordings
     JOIN meetings ON meetings.id = recordings.meeting_id
     JOIN users ON users.id = meetings.owner_id
     WHERE users.email LIKE $1`,
    [`${prefix}%`],
  );
  for (const { object_key: key } of rows) {
    await storage.send(
      new DeleteObjectCommand({
        Bucket: process.env.S3_BUCKET || 'recordings',
        Key: key,
      }),
    );
  }
  await database.query('DELETE FROM users WHERE email LIKE $1', [`${prefix}%`]);
} finally {
  storage.destroy();
  await database.end();
}
