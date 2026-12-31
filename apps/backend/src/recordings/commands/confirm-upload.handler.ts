import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommandHandler, QueryBus, type ICommandHandler } from '@nestjs/cqrs';
import { GetMeetingQuery } from '../../meetings/queries/get-meeting.query.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RecordingStorage } from '../recording-storage.js';
import { toRecording } from '../recording.mapper.js';
import type { Recording } from '../recording.types.js';
import { ConfirmUploadCommand } from './confirm-upload.command.js';

const UPLOAD_NOT_FOUND = 'Upload not found';

@CommandHandler(ConfirmUploadCommand)
export class ConfirmUploadHandler implements ICommandHandler<ConfirmUploadCommand> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: RecordingStorage,
    private readonly queryBus: QueryBus,
  ) {}

  async execute({
    ownerId,
    meetingId,
    uploadId,
  }: ConfirmUploadCommand): Promise<Recording> {
    await this.queryBus.execute(new GetMeetingQuery(ownerId, meetingId));
    const attempt = await this.prisma.recording.findFirst({
      where: { id: uploadId, meetingId },
    });
    // Вытесненной попытки в базе уже нет.
    if (!attempt) throw new NotFoundException(UPLOAD_NOT_FOUND);
    // Повтор подтверждения, ответ на которое потерялся.
    if (attempt.uploadedAt) {
      return toRecording({ ...attempt, uploadedAt: attempt.uploadedAt });
    }

    const size = await this.storage.findSize(attempt.objectKey);
    if (size === null) {
      throw new ConflictException('File has not been uploaded');
    }
    if (size !== Number(attempt.size)) {
      await this.storage.delete(attempt.objectKey);
      throw new ConflictException('Uploaded file size does not match');
    }

    const uploadedAt = new Date();
    const { count } = await this.prisma.recording.updateMany({
      where: { id: uploadId, uploadedAt: null },
      data: { uploadedAt },
    });
    if (!count) throw new NotFoundException(UPLOAD_NOT_FOUND);
    return toRecording({ ...attempt, uploadedAt });
  }
}
