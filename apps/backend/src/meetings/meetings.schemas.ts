import { z } from 'zod';

// Часовой пояс обязателен, иначе время зависело бы от настроек сервера.
const dateTime = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export const createMeetingSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(2000).optional(),
    startsAt: dateTime,
    endsAt: dateTime,
  })
  .refine(({ startsAt, endsAt }) => endsAt > startsAt, {
    message: 'endsAt must be later than startsAt',
    path: ['endsAt'],
  });

export const meetingIdSchema = z.uuid();

export type CreateMeetingDto = z.infer<typeof createMeetingSchema>;
