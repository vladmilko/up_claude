import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '../../prisma/prisma.service.js';
import { meetingSelect } from '../meeting.select.js';
import type { Meeting } from '../meeting.types.js';
import { CreateMeetingCommand } from './create-meeting.command.js';

@CommandHandler(CreateMeetingCommand)
export class CreateMeetingHandler implements ICommandHandler<CreateMeetingCommand> {
  constructor(private readonly prisma: PrismaService) {}

  execute({ ownerId, data }: CreateMeetingCommand): Promise<Meeting> {
    return this.prisma.meeting.create({
      data: { ...data, ownerId },
      select: meetingSelect,
    });
  }
}
