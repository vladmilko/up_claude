import type { ConfigService } from '@nestjs/config';

const GIGABYTE = 1024 ** 3;

export function maxRecordingSize(config: ConfigService): number {
  const value = config.get<string>('RECORDING_MAX_SIZE_BYTES');
  if (!value) return GIGABYTE;
  const size = Number(value);
  // Опечатка в настройке не должна молча снимать ограничение.
  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new Error('RECORDING_MAX_SIZE_BYTES must be a positive integer');
  }
  return size;
}
