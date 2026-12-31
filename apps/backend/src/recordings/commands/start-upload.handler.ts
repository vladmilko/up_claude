import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CommandHandler, QueryBus, type ICommandHandler } from '@nestjs/cqrs';
import { Prisma } from '../../generated/prisma/client.js';
import { GetMeetingQuery } from '../../meetings/queries/get-meeting.query.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { maxRecordingSize } from '../recording-config.js';
import { RecordingStorage } from '../recording-storage.js';
import type { RecordingUpload } from '../recording.types.js';
import { StartUploadCommand } from './start-upload.command.js';

const ALREADY_UPLOADED = 'Meeting already has a recording';
const CONCURRENT_UPLOAD = 'Another upload has just started';

@CommandHandler(StartUploadCommand)
export class StartUploadHandler implements ICommandHandler<StartUploadCommand> {
  private readonly maxSize: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: RecordingStorage,
    private readonly queryBus: QueryBus,
    config: ConfigService,
  ) {
    this.maxSize = maxRecordingSize(config);
  }

  async execute({
    ownerId,
    meetingId,
    file,
  }: StartUploadCommand): Promise<RecordingUpload> {
    // Бросает 404 на чужую и несуществующую встречу.
    await this.queryBus.execute(new GetMeetingQuery(ownerId, meetingId));
    if (file.size > this.maxSize) {
      throw new BadRequestException('File is too large');
    }

    await this.discardUnconfirmed(meetingId);

    const objectKey = `${meetingId}/${randomUUID()}`;
    const { id } = await this.createAttempt({ meetingId, objectKey, ...file });
    const uploadUrl = await this.storage.createUploadUrl(
      objectKey,
      file.contentType,
      file.size,
    );
    return { uploadId: id, uploadUrl };
  }

  /** Вытесняет незавершённую попытку вместе с её объектом. */
  private async discardUnconfirmed(meetingId: string) {
    const previous = await this.prisma.recording.findUnique({
      where: { meetingId },
    });
    if (!previous) return;
    if (previous.uploadedAt) throw new ConflictException(ALREADY_UPLOADED);

    // Условие на uploadedAt: попытку могли подтвердить после чтения.
    const { count } = await this.prisma.recording.deleteMany({
      where: { id: previous.id, uploadedAt: null },
    });
    if (!count) throw new ConflictException(CONCURRENT_UPLOAD);
    await this.storage.delete(previous.objectKey);
  }

  private async createAttempt(data: Prisma.RecordingUncheckedCreateInput) {
    try {
      return await this.prisma.recording.create({ data });
    } catch (error) {
      // Уникальный индекс по meetingId: одновременно начали две загрузки.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(CONCURRENT_UPLOAD);
      }
      throw error;
    }
  }
}
