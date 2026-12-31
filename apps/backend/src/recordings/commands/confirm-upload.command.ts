import { Command } from '@nestjs/cqrs';
import type { Recording } from '../recording.types.js';

export class ConfirmUploadCommand extends Command<Recording> {
  constructor(
    readonly ownerId: string,
    readonly meetingId: string,
    readonly uploadId: string,
  ) {
    super();
  }
}
