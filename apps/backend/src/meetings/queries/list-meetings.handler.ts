import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '../../prisma/prisma.service.js';
import { meetingSelect } from '../meeting.select.js';
import type { Meeting } from '../meeting.types.js';
import { ListMeetingsQuery } from './list-meetings.query.js';

@QueryHandler(ListMeetingsQuery)
export class ListMeetingsHandler implements IQueryHandler<ListMeetingsQuery> {
  constructor(private readonly prisma: PrismaService) {}

  execute({ ownerId }: ListMeetingsQuery): Promise<Meeting[]> {
    return this.prisma.meeting.findMany({
      where: { ownerId },
      orderBy: { startsAt: 'asc' },
      select: meetingSelect,
    });
  }
}
