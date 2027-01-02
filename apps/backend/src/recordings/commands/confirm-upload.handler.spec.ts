import { ConflictException, NotFoundException } from '@nestjs/common';
import type { QueryBus } from '@nestjs/cqrs';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { RecordingStorage } from '../recording-storage.js';
import { ConfirmUploadCommand } from './confirm-upload.command.js';
import { ConfirmUploadHandler } from './confirm-upload.handler.js';

describe('ConfirmUploadHandler', () => {
  const recording = { findFirst: vi.fn(), updateMany: vi.fn() };
  const storage = { findSize: vi.fn(), delete: vi.fn() };
  const queryBus = { execute: vi.fn() };
  const handler = new ConfirmUploadHandler(
    { recording } as unknown as PrismaService,
    storage as unknown as RecordingStorage,
    queryBus as unknown as QueryBus,
  );
  const confirm = () =>
    handler.execute(
      new ConfirmUploadCommand('user-1', 'meeting-1', 'upload-1'),
    );
  const attempt = {
    id: 'upload-1',
    fileName: 'a.mp3',
    contentType: 'audio/mpeg',
    size: 5n,
    objectKey: 'key',
    uploadedAt: null,
  };
  const file = { fileName: 'a.mp3', contentType: 'audio/mpeg', size: 5 };

  beforeEach(() => {
    vi.resetAllMocks();
    recording.findFirst.mockResolvedValue(attempt);
    recording.updateMany.mockResolvedValue({ count: 1 });
    storage.findSize.mockResolvedValue(5);
  });

  it('подтверждает объект заявленного размера', async () => {
    await expect(confirm()).resolves.toEqual({
      id: 'upload-1',
      ...file,
      uploadedAt: expect.any(Date),
    });
    expect(recording.findFirst).toHaveBeenCalledWith({
      where: { id: 'upload-1', meetingId: 'meeting-1' },
    });
    expect(storage.findSize).toHaveBeenCalledWith('key');
    expect(recording.updateMany).toHaveBeenCalledWith({
      where: { id: 'upload-1', uploadedAt: null },
      data: { uploadedAt: expect.any(Date) },
    });
  });

  it('повторное подтверждение отдаёт ту же запись', async () => {
    const uploadedAt = new Date('2026-06-10T12:00Z');
    recording.findFirst.mockResolvedValue({ ...attempt, uploadedAt });

    await expect(confirm()).resolves.toEqual({
      id: 'upload-1',
      ...file,
      uploadedAt,
    });
    expect(recording.updateMany).not.toHaveBeenCalled();
  });

  it('не подтверждает вытесненную попытку', async () => {
    recording.findFirst.mockResolvedValue(null);

    await expect(confirm()).rejects.toThrow(NotFoundException);
    expect(storage.findSize).not.toHaveBeenCalled();
  });

  it('не подтверждает попытку, вытесненную во время проверки', async () => {
    recording.updateMany.mockResolvedValue({ count: 0 });

    await expect(confirm()).rejects.toThrow(NotFoundException);
  });

  it('не подтверждает загрузку без объекта', async () => {
    storage.findSize.mockResolvedValue(null);

    await expect(confirm()).rejects.toThrow(ConflictException);
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('удаляет объект другого размера', async () => {
    storage.findSize.mockResolvedValue(6);

    await expect(confirm()).rejects.toThrow(ConflictException);
    expect(storage.delete).toHaveBeenCalledWith('key');
    expect(recording.updateMany).not.toHaveBeenCalled();
  });
});
