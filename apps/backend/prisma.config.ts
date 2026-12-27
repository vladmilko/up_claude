import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Без env(): `prisma generate` должен работать и без DATABASE_URL.
  datasource: { url: process.env.DATABASE_URL },
});
