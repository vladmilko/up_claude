import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { QueryBus } from '@nestjs/cqrs';
import { Prisma } from '../../generated/prisma/client.js';
import { GetMeetingQuery } from '../../meetings/queries/get-meeting.query.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { RecordingStorage } from '../recording-storage.js';
import { StartUploadCommand } from './start-upload.command.js';
import { StartUploadHandler } from './start-upload.handler.js';

describe('StartUploadHandler', () => {
  const recording = {
    findUnique: vi.fn(),
    deleteMany: vi.fn(),
    create: vi.fn(),
  };
  const storage = { createUploadUrl: vi.fn(), delete: vi.fn() };
  const queryBus = { execute: vi.fn() };
  const handler = new StartUploadHandler(
    { recording } as unknown as PrismaService,
    storage as unknown as RecordingStorage,
    queryBus as unknown as QueryBus,
    { get: () => '100' } as unknown as ConfigService,
  );
  const file = {
    fileName: 'a.mp3',
    contentType: 'audio/mpeg' as const,
    size: 100,
  };
  const start = (override: object = {}) =>
    handler.execute(
      new StartUploadCommand('user-1', 'meeting-1', { ...file, ...override }),
    );
  const unconfirmed = { id: 'old', objectKey: 'old-key', uploadedAt: null };

  beforeEach(() => {
    vi.resetAllMocks();
    recording.create.mockResolvedValue({ id: 'upload-1' });
    recording.deleteMany.mockResolvedValue({ count: 1 });
    storage.createUploadUrl.mockResolvedValue('http://upload');
  });

  it('создаёт попытку и выдаёт ссылку на тот же объект', async () => {
    await expect(start()).resolves.toEqual({
      uploadId: 'upload-1',
      uploadUrl: 'http://upload',
    });
    expect(queryBus.execute).toHaveBeenCalledWith(
      new GetMeetingQuery('user-1', 'meeting-1'),
    );
    const { data } = recording.create.mock.calls[0][0];
    expect(data).toEqual({
      meetingId: 'meeting-1',
      objectKey: expect.stringMatching(/^meeting-1\/.+/),
      ...file,
    });
    expect(storage.createUploadUrl).toHaveBeenCalledWith(
      data.objectKey,
      'audio/mpeg',
      100,
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('ничего не меняет для чужой встречи', async () => {
    queryBus.execute.mockRejectedValue(new NotFoundException());

    await expect(start()).rejects.toThrow(NotFoundException);
    expect(recording.create).not.toHaveBeenCalled();
  });

  it('отклоняет файл больше лимита', async () => {
    await expect(start({ size: 101 })).rejects.toThrow(BadRequestException);
    expect(recording.create).not.toHaveBeenCalled();
  });

  it('вытесняет незавершённую попытку и удаляет её объект', async () => {
    recording.findUnique.mockResolvedValue(unconfirmed);

    await start();

    expect(recording.deleteMany).toHaveBeenCalledWith({
      where: { id: 'old', uploadedAt: null },
    });
    expect(storage.delete).toHaveBeenCalledWith('old-key');
  });

  it('не заменяет загруженную запись', async () => {
    recording.findUnique.mockResolvedValue({
      ...unconfirmed,
      uploadedAt: new Date(),
    });

    await expect(start()).rejects.toThrow(ConflictException);
    expect(recording.deleteMany).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('не удаляет объект, если попытку успели подтвердить', async () => {
    recording.findUnique.mockResolvedValue(unconfirmed);
    recording.deleteMany.mockResolvedValue({ count: 0 });

    await expect(start()).rejects.toThrow(ConflictException);
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('отвечает конфликтом на одновременное начало загрузки', async () => {
    recording.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(start()).rejects.toThrow(ConflictException);
  });

  it('не скрывает другие ошибки базы', async () => {
    recording.create.mockRejectedValue(new Error('down'));

    await expect(start()).rejects.toThrow('down');
  });
});
