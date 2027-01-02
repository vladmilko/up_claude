import type { Metadata } from 'next';
import { MeetingShell } from '../meeting-shell';
import { MeetingForm } from './meeting-form';

export const metadata: Metadata = {
  title: 'Новая встреча',
};

export default function NewMeetingPage() {
  return (
    <MeetingShell>
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
        Новая встреча
      </h1>
      <MeetingForm />
    </MeetingShell>
  );
}
