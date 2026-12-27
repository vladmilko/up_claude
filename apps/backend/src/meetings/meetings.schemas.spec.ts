import { createMeetingSchema, meetingIdSchema } from './meetings.schemas.js';

const valid = {
  title: 'Планёрка',
  description: 'Итоги недели',
  startsAt: '2027-01-10T10:00:00.000Z',
  endsAt: '2027-01-10T11:00:00.000Z',
};

describe('createMeetingSchema', () => {
  it('принимает корректные данные и превращает даты в Date', () => {
    expect(createMeetingSchema.parse(valid)).toEqual({
      ...valid,
      startsAt: new Date(valid.startsAt),
      endsAt: new Date(valid.endsAt),
    });
  });

  it('не требует description', () => {
    const { description: _, ...body } = valid;

    expect(createMeetingSchema.safeParse(body).success).toBe(true);
  });

  it('принимает дату со смещением часового пояса', () => {
    const result = createMeetingSchema.parse({
      ...valid,
      startsAt: '2027-01-10T13:00:00+03:00',
    });

    expect(result.startsAt).toEqual(new Date(valid.startsAt));
  });

  it('обрезает пробелы в title и отбрасывает лишние поля', () => {
    const result = createMeetingSchema.parse({
      ...valid,
      title: '  Планёрка  ',
      ownerId: 'someone-else',
    });

    expect(result.title).toBe('Планёрка');
    expect(result).not.toHaveProperty('ownerId');
  });

  it.each<[string, object]>([
    ['нет title', { title: undefined }],
    ['title из пробелов', { title: '   ' }],
    ['title длиннее 200 символов', { title: 'a'.repeat(201) }],
    ['description длиннее 2000 символов', { description: 'a'.repeat(2001) }],
    ['нет startsAt', { startsAt: undefined }],
    ['нет endsAt', { endsAt: undefined }],
    ['startsAt не дата', { startsAt: 'завтра' }],
    ['startsAt числом', { startsAt: 1_800_000_000 }],
    ['дата без часового пояса', { startsAt: '2027-01-10T10:00:00' }],
    ['endsAt равен startsAt', { endsAt: valid.startsAt }],
    ['endsAt раньше startsAt', { endsAt: '2027-01-10T09:00:00.000Z' }],
  ])('отклоняет: %s', (_name, override) => {
    // Без этой проверки тест прошёл бы и со схемой, отклоняющей всё.
    expect(createMeetingSchema.safeParse(valid).success).toBe(true);
    expect(
      createMeetingSchema.safeParse({ ...valid, ...override }).success,
    ).toBe(false);
  });
});

describe('meetingIdSchema', () => {
  const id = '3f2b8c1e-9a4d-4e7b-8f21-6c5d0a9b1e34';

  it('принимает UUID', () => {
    expect(meetingIdSchema.parse(id)).toBe(id);
  });

  it('отклоняет строку, не похожую на UUID', () => {
    expect(meetingIdSchema.safeParse(id).success).toBe(true);
    expect(meetingIdSchema.safeParse('42').success).toBe(false);
  });
});
