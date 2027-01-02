import type { CommandBus, QueryBus } from '@nestjs/cqrs';
import type { AuthUser } from '../auth/auth.types.js';
import { ConfirmUploadCommand } from './commands/confirm-upload.command.js';
import { DeleteRecordingCommand } from './commands/delete-recording.command.js';
import { StartUploadCommand } from './commands/start-upload.command.js';
import { GetRecordingQuery } from './queries/get-recording.query.js';
import { RecordingsController } from './recordings.controller.js';

describe('RecordingsController', () => {
  const commandBus = { execute: vi.fn() };
  const queryBus = { execute: vi.fn() };
  const controller = new RecordingsController(
    commandBus as unknown as CommandBus,
    queryBus as unknown as QueryBus,
  );
  const user = { id: 'user-1' } as AuthUser;

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('читает запись через QueryBus', () => {
    void controller.findOne(user, 'meeting-1');

    expect(queryBus.execute).toHaveBeenCalledWith(
      new GetRecordingQuery('user-1', 'meeting-1'),
    );
  });

  it('удаляет запись через CommandBus', () => {
    void controller.remove(user, 'meeting-1', 'upload-1');

    expect(commandBus.execute).toHaveBeenCalledWith(
      new DeleteRecordingCommand('user-1', 'meeting-1', 'upload-1'),
    );
  });

  it('начинает и подтверждает загрузку через CommandBus', () => {
    const file = { fileName: 'a.mp3', contentType: 'audio/mpeg', size: 1 };
    void controller.startUpload(user, 'meeting-1', file as never);
    void controller.confirmUpload(user, 'meeting-1', 'upload-1');

    expect(commandBus.execute.mock.calls).toEqual([
      [new StartUploadCommand('user-1', 'meeting-1', file as never)],
      [new ConfirmUploadCommand('user-1', 'meeting-1', 'upload-1')],
    ]);
  });
});
