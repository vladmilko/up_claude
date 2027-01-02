import { ConflictException } from '@nestjs/common';
import { CommandHandler, QueryBus, type ICommandHandler } from '@nestjs/cqrs';
import { GetMeetingQuery } from '../../meetings/queries/get-meeting.query.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RecordingStorage } from '../recording-storage.js';
import { DeleteRecordingCommand } from './delete-recording.command.js';

@CommandHandler(DeleteRecordingCommand)
export class DeleteRecordingHandler implements ICommandHandler<DeleteRecordingCommand> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: RecordingStorage,
    private readonly queryBus: QueryBus,
  ) {}

  /** Повтор безопасен: без записи ничего не происходит. */
  async execute({
    ownerId,
    meetingId,
    recordingId,
  }: DeleteRecordingCommand): Promise<void> {
    await this.queryBus.execute(new GetMeetingQuery(ownerId, meetingId));
    const row = await this.prisma.recording.findUnique({
      where: { meetingId },
    });
    // Незавершённая загрузка записью не является: её вытесняет новая попытка.
    if (!row?.uploadedAt) return;
    // Удаляется только названная запись: заменившую её никто не подтверждал.
    if (row.id !== recordingId) {
      throw new ConflictException('Recording has been replaced');
    }

    // Сначала объект: пока строка цела, неудавшееся удаление можно повторить.
    await this.storage.delete(row.objectKey);
    await this.prisma.recording.deleteMany({ where: { id: row.id } });
  }
}
