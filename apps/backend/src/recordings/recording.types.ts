/** Подтверждённая запись встречи в том виде, в каком её получает клиент. */
export interface Recording {
  fileName: string;
  contentType: string;
  size: number;
  uploadedAt: Date;
}

export interface RecordingState {
  recording: Recording | null;
  /** Предельный размер записи: `ui` отклоняет больший файл до передачи. */
  maxSizeBytes: number;
}

/** Попытка загрузки: куда передать файл и чем её подтвердить. */
export interface RecordingUpload {
  uploadId: string;
  uploadUrl: string;
}
