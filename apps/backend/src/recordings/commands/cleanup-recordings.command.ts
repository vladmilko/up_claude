import { Command } from '@nestjs/cqrs';

/** Сколько брошенных попыток и осиротевших объектов удалено. */
export interface CleanupResult {
  attempts: number;
  objects: number;
}

export class CleanupRecordingsCommand extends Command<CleanupResult> {}
