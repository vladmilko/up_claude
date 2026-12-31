import { Command } from '@nestjs/cqrs';
import type { RecordingUpload } from '../recording.types.js';
import type { StartUploadDto } from '../recordings.schemas.js';

export class StartUploadCommand extends Command<RecordingUpload> {
  constructor(
    readonly ownerId: string,
    readonly meetingId: string,
    readonly file: StartUploadDto,
  ) {
    super();
  }
}
