import { ConflictException, NotFoundException } from '@nestjs/common';
import type { QueryBus } from '@nestjs/cqrs';
import { GetMeetingQuery } from '../../meetings/queries/get-meeting.query.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { RecordingStorage } from '../recording-storage.js';
import { DeleteRecordingCommand } from './delete-recording.command.js';
import { DeleteRecordingHandler } from './delete-recording.handler.js';

describe('DeleteRecordingHandler', () => {
  const recording = { findUnique: vi.fn(), deleteMany: vi.fn() };
  const storage = { delete: vi.fn() };
  const queryBus = { execute: vi.fn() };
  const handler = new DeleteRecordingHandler(
    { recording } as unknown as PrismaService,
    storage as unknown as RecordingStorage,
    queryBus as unknown as QueryBus,
  );
  const remove = () =>
    handler.execute(
      new DeleteRecordingCommand('user-1', 'meeting-1', 'upload-1'),
    );
  const row = { id: 'upload-1', objectKey: 'key', uploadedAt: new Date() };

  beforeEach(() => {
    vi.resetAllMocks();
    recording.findUnique.mockResolvedValue(row);
  });

  it('удаляет объект и строку записи', async () => {
    await remove();

    expect(queryBus.execute).toHaveBeenCalledWith(
      new GetMeetingQuery('user-1', 'meeting-1'),
    );
    expect(recording.findUnique).toHaveBeenCalledWith({
      where: { meetingId: 'meeting-1' },
    });
    expect(storage.delete).toHaveBeenCalledWith('key');
    expect(recording.deleteMany).toHaveBeenCalledWith({
      where: { id: 'upload-1' },
    });
  });

  // Иначе объект остался бы в хранилище без ссылки на него.
  it('оставляет строку, если объект удалить не удалось', async () => {
    storage.delete.mockRejectedValue(new Error('down'));

    await expect(remove()).rejects.toThrow('down');
    expect(recording.deleteMany).not.toHaveBeenCalled();
  });

  it.each([
    ['записи нет', null],
    ['загрузка не завершена', { ...row, uploadedAt: null }],
  ])('ничего не удаляет, когда %s', async (_name, found) => {
    recording.findUnique.mockResolvedValue(found);

    await remove();

    expect(storage.delete).not.toHaveBeenCalled();
    expect(recording.deleteMany).not.toHaveBeenCalled();
  });

  // Пока пользователь подтверждал, запись удалили и загрузили другую.
  it('не трогает запись, загруженную взамен названной', async () => {
    recording.findUnique.mockResolvedValue({ ...row, id: 'upload-2' });

    await expect(remove()).rejects.toThrow(ConflictException);
    expect(storage.delete).not.toHaveBeenCalled();
    expect(recording.deleteMany).not.toHaveBeenCalled();
  });

  it('ничего не удаляет у чужой встречи', async () => {
    queryBus.execute.mockRejectedValue(new NotFoundException());

    await expect(remove()).rejects.toThrow(NotFoundException);
    expect(recording.findUnique).not.toHaveBeenCalled();
  });
});
