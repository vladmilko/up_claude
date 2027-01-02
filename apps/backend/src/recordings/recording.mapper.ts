import type { Recording } from './recording.types.js';

export function toRecording(row: {
  id: string;
  fileName: string;
  contentType: string;
  size: bigint;
  uploadedAt: Date;
}): Recording {
  return {
    id: row.id,
    fileName: row.fileName,
    contentType: row.contentType,
    size: Number(row.size),
    uploadedAt: row.uploadedAt,
  };
}
