import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ConfirmUploadHandler } from './commands/confirm-upload.handler.js';
import { StartUploadHandler } from './commands/start-upload.handler.js';
import { GetRecordingHandler } from './queries/get-recording.handler.js';
import { RecordingStorage } from './recording-storage.js';
import { RecordingsController } from './recordings.controller.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [RecordingsController],
  providers: [
    RecordingStorage,
    StartUploadHandler,
    ConfirmUploadHandler,
    GetRecordingHandler,
  ],
})
export class RecordingsModule {}
