import { Command } from '@nestjs/cqrs';
import type { Meeting } from '../meeting.types.js';
import type { CreateMeetingDto } from '../meetings.schemas.js';

export class CreateMeetingCommand extends Command<Meeting> {
  constructor(
    readonly ownerId: string,
    readonly data: CreateMeetingDto,
  ) {
    super();
  }
}
