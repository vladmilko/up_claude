import { MeetingShell } from '../meeting-shell';

export default function MeetingNotFound() {
  return (
    <MeetingShell>
      <h1 className="font-display text-3xl font-medium tracking-tight">
        Встреча не найдена
      </h1>
      <p className="text-muted">Проверьте ссылку.</p>
    </MeetingShell>
  );
}
