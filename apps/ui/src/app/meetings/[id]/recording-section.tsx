import type { RecordingState } from '@/lib/recordings';
import { RetryButton } from '../../retry-button';
import { RecordingInfo } from './recording-info';
import { RecordingUpload } from './recording-upload';

export function RecordingSection({
  meetingId,
  state,
}: {
  meetingId: string;
  state: RecordingState | 'unavailable';
}) {
  return (
    <section
      aria-labelledby="recording-heading"
      className="flex w-full flex-col items-start gap-4"
    >
      <h2
        id="recording-heading"
        tabIndex={-1}
        className="font-display text-xl font-medium"
      >
        Запись встречи
      </h2>
      {state === 'unavailable' ? (
        <div role="alert" className="flex flex-col items-start gap-4">
          <p className="text-danger">
            Не удалось загрузить запись встречи. Сервис временно недоступен.
          </p>
          <RetryButton />
        </div>
      ) : state.recording ? (
        // key: диалог и ошибка удаления не должны перейти на другую встречу.
        <RecordingInfo
          key={meetingId}
          meetingId={meetingId}
          recording={state.recording}
        />
      ) : (
        // key: состояние загрузки не должно перейти на другую встречу.
        <RecordingUpload
          key={meetingId}
          meetingId={meetingId}
          maxSizeBytes={state.maxSizeBytes}
        />
      )}
    </section>
  );
}
