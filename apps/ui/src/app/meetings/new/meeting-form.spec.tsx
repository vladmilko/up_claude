import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMeeting, type CreateMeetingState } from './actions';
import { MeetingForm } from './meeting-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ bfcacheId: '1' }),
}));
vi.mock('./actions', () => ({ createMeeting: vi.fn() }));

function setup() {
  const user = userEvent.setup();
  render(<MeetingForm />);
  const field = (label: RegExp) =>
    screen.getByLabelText<HTMLInputElement>(label);
  return {
    user,
    title: field(/^Название/),
    description: field(/^Описание/),
    startsAt: field(/^Начало/),
    endsAt: field(/^Окончание/),
    submit: screen.getByRole('button', { name: 'Создать встречу' }),
  };
}

const enter = (input: HTMLInputElement, value: string) =>
  fireEvent.change(input, { target: { value } });

describe('MeetingForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('asks for the required fields and focuses the first one', async () => {
    const { user, title, submit } = setup();

    await user.click(submit);

    expect(screen.getByText('Введите название')).toBeTruthy();
    expect(screen.getByText('Укажите начало')).toBeTruthy();
    expect(screen.getByText('Укажите окончание')).toBeTruthy();
    expect(document.activeElement).toBe(title);
    expect(createMeeting).not.toHaveBeenCalled();
  });

  it('rejects an end that is not later than the start', async () => {
    const { user, title, startsAt, endsAt, submit } = setup();

    enter(title, 'Планёрка');
    enter(startsAt, '2027-01-10T11:00');
    enter(endsAt, '2027-01-10T11:00');
    await user.click(submit);

    expect(screen.getByText('Окончание должно быть позже начала')).toBeTruthy();
    expect(document.activeElement).toBe(endsAt);
    expect(createMeeting).not.toHaveBeenCalled();

    enter(endsAt, '2027-01-10T12:00');

    expect(screen.queryByText('Окончание должно быть позже начала')).toBeNull();
  });

  // Поле принимает и пятизначный год, а `Date` такую строку не читает.
  it('rejects a date it cannot read', async () => {
    const { user, title, startsAt, endsAt, submit } = setup();

    enter(title, 'Планёрка');
    enter(startsAt, '20270-01-10T10:00');
    enter(endsAt, '20270-01-10T11:00');
    await user.click(submit);

    expect(screen.getAllByText('Проверьте дату')).toHaveLength(2);
    expect(createMeeting).not.toHaveBeenCalled();
  });

  it('limits the length of the title and the description', async () => {
    const { user, title, description, submit } = setup();

    enter(title, 'а'.repeat(201));
    enter(description, 'б'.repeat(2001));
    await user.click(submit);

    expect(screen.getByText('Не длиннее 200 символов')).toBeTruthy();
    expect(screen.getByText('Не длиннее 2000 символов')).toBeTruthy();
  });

  it('sends the time as an absolute moment and keeps the input on failure', async () => {
    let finish: (state: CreateMeetingState) => void = () => {};
    vi.mocked(createMeeting).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { user, title, description, startsAt, endsAt, submit } = setup();

    enter(title, 'Планёрка');
    enter(description, 'Итоги');
    enter(startsAt, '2027-01-10T10:00');
    enter(endsAt, '2027-01-10T11:00');
    await user.click(submit);

    expect(screen.getByText('Создаём…')).toBeTruthy();
    const formData = vi.mocked(createMeeting).mock.calls[0][1];
    expect(Object.fromEntries(formData)).toEqual({
      title: 'Планёрка',
      description: 'Итоги',
      // Без смещения строка читается как местное время.
      startsAt: new Date(2027, 0, 10, 10).toISOString(),
      endsAt: new Date(2027, 0, 10, 11).toISOString(),
    });

    await act(async () => finish({ formError: 'Сервис недоступен' }));

    expect(screen.getByRole('alert').textContent).toContain(
      'Сервис недоступен',
    );
    expect(title.value).toBe('Планёрка');
    expect(startsAt.value).toBe('2027-01-10T10:00');
  });
});
