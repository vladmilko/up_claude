import type { ConfigService } from '@nestjs/config';
import type { QueryBus } from '@nestjs/cqrs';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { GetRecordingHandler } from './get-recording.handler.js';
import { GetRecordingQuery } from './get-recording.query.js';

describe('GetRecordingHandler', () => {
  const findUnique = vi.fn();
  const handler = new GetRecordingHandler(
    { recording: { findUnique } } as unknown as PrismaService,
    { execute: vi.fn() } as unknown as QueryBus,
    { get: () => '100' } as unknown as ConfigService,
  );
  const get = () =>
    handler.execute(new GetRecordingQuery('user-1', 'meeting-1'));
  const row = {
    id: 'upload-1',
    objectKey: 'key',
    fileName: 'a.mp3',
    contentType: 'audio/mpeg',
    size: 5n,
    uploadedAt: new Date('2026-06-10T12:00Z'),
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('отдаёт подтверждённую запись без служебных полей', async () => {
    findUnique.mockResolvedValue(row);

    await expect(get()).resolves.toEqual({
      recording: {
        fileName: 'a.mp3',
        contentType: 'audio/mpeg',
        size: 5,
        uploadedAt: row.uploadedAt,
      },
      maxSizeBytes: 100,
    });
  });

  it.each([
    ['загрузки не было', null],
    ['загрузка не завершена', { ...row, uploadedAt: null }],
  ])('записи нет: %s', async (_name, found) => {
    findUnique.mockResolvedValue(found);

    await expect(get()).resolves.toEqual({
      recording: null,
      maxSizeBytes: 100,
    });
  });
});
