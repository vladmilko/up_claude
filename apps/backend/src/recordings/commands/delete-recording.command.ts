import { Command } from '@nestjs/cqrs';

export class DeleteRecordingCommand extends Command<void> {
  constructor(
    readonly ownerId: string,
    readonly meetingId: string,
    readonly recordingId: string,
  ) {
    super();
  }
}
