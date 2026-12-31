import { ConfigService } from '@nestjs/config';
import { QueryBus, QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { GetMeetingQuery } from '../../meetings/queries/get-meeting.query.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { maxRecordingSize } from '../recording-config.js';
import { RecordingStorage } from '../recording-storage.js';
import { toRecording } from '../recording.mapper.js';
import type { RecordingState } from '../recording.types.js';
import { GetRecordingQuery } from './get-recording.query.js';

@QueryHandler(GetRecordingQuery)
export class GetRecordingHandler implements IQueryHandler<GetRecordingQuery> {
  private readonly maxSizeBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: RecordingStorage,
    private readonly queryBus: QueryBus,
    config: ConfigService,
  ) {
    this.maxSizeBytes = maxRecordingSize(config);
  }

  async execute({
    ownerId,
    meetingId,
  }: GetRecordingQuery): Promise<RecordingState> {
    await this.queryBus.execute(new GetMeetingQuery(ownerId, meetingId));
    const row = await this.prisma.recording.findUnique({
      where: { meetingId },
    });
    return {
      // Незавершённая загрузка записью не является.
      recording: row?.uploadedAt
        ? {
            ...toRecording({ ...row, uploadedAt: row.uploadedAt }),
            playbackUrl: await this.storage.createPlaybackUrl(row.objectKey),
            downloadUrl: await this.storage.createDownloadUrl(
              row.objectKey,
              row.fileName,
            ),
          }
        : null,
      maxSizeBytes: this.maxSizeBytes,
    };
  }
}
