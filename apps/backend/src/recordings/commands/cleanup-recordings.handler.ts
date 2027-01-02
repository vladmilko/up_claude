import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RecordingStorage } from '../recording-storage.js';
import {
  CleanupRecordingsCommand,
  type CleanupResult,
} from './cleanup-recordings.command.js';

// Заметно больше срока ссылки и времени передачи 1 ГБ по медленному каналу.
const ABANDONED_AFTER_MS = 24 * 60 * 60 * 1000;

@CommandHandler(CleanupRecordingsCommand)
export class CleanupRecordingsHandler implements ICommandHandler<CleanupRecordingsCommand> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: RecordingStorage,
  ) {}

  /** Повтор безопасен: неудавшееся удаление доделает следующий запуск. */
  async execute(): Promise<CleanupResult> {
    return {
      attempts: await this.removeAbandonedAttempts(),
      objects: await this.removeOrphanedObjects(),
    };
  }

  private async removeAbandonedAttempts(): Promise<number> {
    const abandoned = await this.prisma.recording.findMany({
      where: {
        uploadedAt: null,
        createdAt: { lt: new Date(Date.now() - ABANDONED_AFTER_MS) },
      },
    });
    let removed = 0;
    for (const { id, objectKey } of abandoned) {
      // Сначала строка: подтверждённую после чтения попытку удалять нельзя.
      const { count } = await this.prisma.recording.deleteMany({
        where: { id, uploadedAt: null },
      });
      if (!count) continue;
      await this.storage.delete(objectKey);
      removed++;
    }
    return removed;
  }

  private async removeOrphanedObjects(): Promise<number> {
    let removed = 0;
    for await (const keys of this.storage.listKeys()) {
      // Строки читаются после списка: объект появляется только после своей
      // строки, поэтому идущая загрузка сиротой не окажется.
      const rows = await this.prisma.recording.findMany({
        where: { objectKey: { in: keys } },
        select: { objectKey: true },
      });
      const known = new Set(rows.map(({ objectKey }) => objectKey));
      for (const key of keys) {
        if (known.has(key)) continue;
        await this.storage.delete(key);
        removed++;
      }
    }
    return removed;
  }
}
