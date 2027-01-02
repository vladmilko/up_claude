/** Подтверждённая запись встречи в том виде, в каком её получает клиент. */
export interface Recording {
  /** Называет запись при удалении: взамен неё могли загрузить другую. */
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedAt: Date;
}

/** Временные подписанные ссылки на объект записи в хранилище. */
export interface RecordingLinks {
  playbackUrl: string;
  downloadUrl: string;
}

export interface RecordingState {
  recording: (Recording & RecordingLinks) | null;
  /** Предельный размер записи: `ui` отклоняет больший файл до передачи. */
  maxSizeBytes: number;
}

/** Попытка загрузки: куда передать файл и чем её подтвердить. */
export interface RecordingUpload {
  uploadId: string;
  uploadUrl: string;
}
