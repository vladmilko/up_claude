import { z } from 'zod';

// MP3, M4A, WAV, OGG, MP4 и WebM с распространёнными вариантами их MIME.
const CONTENT_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/vnd.wave',
  'audio/ogg',
  'video/ogg',
  'application/ogg',
  'video/mp4',
  'video/webm',
  'audio/webm',
] as const;

// Предельный размер задаётся настройкой, поэтому проверяется в обработчике.
export const startUploadSchema = z.object({
  fileName: z.string().min(1).max(255),
  contentType: z.enum(CONTENT_TYPES),
  size: z.int().positive(),
});

export const uploadIdSchema = z.uuid();
// Запись получает id попытки загрузки, которой она стала.
export const recordingIdSchema = z.uuid();

export type StartUploadDto = z.infer<typeof startUploadSchema>;
