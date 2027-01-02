import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { meetingIdSchema } from '../meetings/meetings.schemas.js';
import { ConfirmUploadCommand } from './commands/confirm-upload.command.js';
import { DeleteRecordingCommand } from './commands/delete-recording.command.js';
import { StartUploadCommand } from './commands/start-upload.command.js';
import { GetRecordingQuery } from './queries/get-recording.query.js';
import {
  recordingIdSchema,
  startUploadSchema,
  uploadIdSchema,
  type StartUploadDto,
} from './recordings.schemas.js';

@Controller('meetings/:meetingId/recording')
@UseGuards(JwtAuthGuard)
export class RecordingsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('meetingId', { schema: meetingIdSchema }) meetingId: string,
  ) {
    return this.queryBus.execute(new GetRecordingQuery(user.id, meetingId));
  }

  @Delete()
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('meetingId', { schema: meetingIdSchema }) meetingId: string,
    @Query('recordingId', { schema: recordingIdSchema }) recordingId: string,
  ) {
    return this.commandBus.execute(
      new DeleteRecordingCommand(user.id, meetingId, recordingId),
    );
  }

  @Post('uploads')
  startUpload(
    @CurrentUser() user: AuthUser,
    @Param('meetingId', { schema: meetingIdSchema }) meetingId: string,
    @Body({ schema: startUploadSchema }) file: StartUploadDto,
  ) {
    return this.commandBus.execute(
      new StartUploadCommand(user.id, meetingId, file),
    );
  }

  @Post('uploads/:uploadId/confirm')
  @HttpCode(200)
  confirmUpload(
    @CurrentUser() user: AuthUser,
    @Param('meetingId', { schema: meetingIdSchema }) meetingId: string,
    @Param('uploadId', { schema: uploadIdSchema }) uploadId: string,
  ) {
    return this.commandBus.execute(
      new ConfirmUploadCommand(user.id, meetingId, uploadId),
    );
  }
}
