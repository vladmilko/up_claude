import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateMeetingCommand } from './commands/create-meeting.command.js';
import {
  createMeetingSchema,
  meetingIdSchema,
  type CreateMeetingDto,
} from './meetings.schemas.js';
import { GetMeetingQuery } from './queries/get-meeting.query.js';
import { ListMeetingsQuery } from './queries/list-meetings.query.js';

@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class MeetingsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createMeetingSchema }) dto: CreateMeetingDto,
  ) {
    return this.commandBus.execute(new CreateMeetingCommand(user.id, dto));
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.queryBus.execute(new ListMeetingsQuery(user.id));
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: meetingIdSchema }) id: string,
  ) {
    return this.queryBus.execute(new GetMeetingQuery(user.id, id));
  }
}
