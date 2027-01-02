import 'server-only';
import { requestBackend } from './backend';

export interface Recording {
  /** Называет запись при удалении. */
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedAt: string;
}

/** Запись с временными ссылками прямо в хранилище. */
export interface PlayableRecording extends Recording {
  playbackUrl: string;
  downloadUrl: string;
}

export interface RecordingState {
  recording: PlayableRecording | null;
  maxSizeBytes: number;
}

export async function fetchRecording(
  token: string,
  meetingId: string,
): Promise<RecordingState | 'unauthorized' | 'unavailable'> {
  const response = await requestBackend(
    `/meetings/${encodeURIComponent(meetingId)}/recording`,
    token,
  );
  if (response?.status === 401) return 'unauthorized';
  if (!response?.ok) return 'unavailable';
  try {
    return (await response.json()) as RecordingState;
  } catch {
    return 'unavailable';
  }
}
