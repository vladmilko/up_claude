import type { ConfigService } from '@nestjs/config';
import type { QueryBus } from '@nestjs/cqrs';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { RecordingStorage } from '../recording-storage.js';
import { GetRecordingHandler } from './get-recording.handler.js';
import { GetRecordingQuery } from './get-recording.query.js';

describe('GetRecordingHandler', () => {
  const findUnique = vi.fn();
  const storage = {
    createPlaybackUrl: vi.fn(),
    createDownloadUrl: vi.fn(),
  };
  const handler = new GetRecordingHandler(
    { recording: { findUnique } } as unknown as PrismaService,
    storage as unknown as RecordingStorage,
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

  it('отдаёт подтверждённую запись со ссылками и без служебных полей', async () => {
    findUnique.mockResolvedValue(row);
    storage.createPlaybackUrl.mockResolvedValue('play');
    storage.createDownloadUrl.mockResolvedValue('download');

    await expect(get()).resolves.toEqual({
      recording: {
        id: 'upload-1',
        fileName: 'a.mp3',
        contentType: 'audio/mpeg',
        size: 5,
        uploadedAt: row.uploadedAt,
        playbackUrl: 'play',
        downloadUrl: 'download',
      },
      maxSizeBytes: 100,
    });
    expect(storage.createPlaybackUrl).toHaveBeenCalledWith('key');
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('key', 'a.mp3');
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
