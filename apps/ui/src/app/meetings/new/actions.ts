'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requestBackend } from '@/lib/backend';
import { readToken } from '@/lib/session';

export interface CreateMeetingState {
  formError?: string;
}

const UNAVAILABLE: CreateMeetingState = {
  formError: 'Сервис временно недоступен. Попробуйте ещё раз.',
};

export async function createMeeting(
  _previous: CreateMeetingState,
  formData: FormData,
): Promise<CreateMeetingState> {
  const token = await readToken();
  if (!token) redirect('/login');

  const field = (name: string) => String(formData.get(name) ?? '');
  const response = await requestBackend('/meetings', token, {
    method: 'POST',
    body: {
      title: field('title').trim(),
      // Форма передаёт переносы как CRLF, а предел длины считает по LF.
      description: field('description').replace(/\r\n/g, '\n') || undefined,
      startsAt: field('startsAt'),
      endsAt: field('endsAt'),
    },
  });

  if (response?.status === 401) redirect('/login');
  if (response?.status === 400) {
    return {
      formError: 'Проверьте поля: встреча с такими данными не принята.',
    };
  }
  if (!response?.ok) return UNAVAILABLE;

  const created = (await response.json().catch(() => null)) as {
    id?: unknown;
  } | null;
  if (typeof created?.id !== 'string') return UNAVAILABLE;

  // Списки встреч, уже открытые в этой вкладке, устарели.
  revalidatePath('/', 'layout');
  redirect(`/meetings/${created.id}`);
}
