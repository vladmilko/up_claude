// Уборка хранилища записей отдельным запуском: расписание задаёт тот, кто
// разворачивает сервис.
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CommandBus } from '@nestjs/cqrs';
import { AppModule } from './app.module.js';
import { CleanupRecordingsCommand } from './recordings/commands/cleanup-recordings.command.js';

const app = await NestFactory.createApplicationContext(AppModule);
try {
  const { attempts, objects } = await app
    .get(CommandBus)
    .execute(new CleanupRecordingsCommand());
  new Logger('Cleanup').log(
    `Удалено брошенных попыток: ${attempts}, объектов без записи: ${objects}`,
  );
} finally {
  await app.close();
}
