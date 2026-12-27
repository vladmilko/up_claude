import { NotFoundException } from '@nestjs/common';
import type { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CreateMeetingCommand } from './commands/create-meeting.command.js';
import { MeetingsController } from './meetings.controller.js';
import { GetMeetingQuery } from './queries/get-meeting.query.js';
import { ListMeetingsQuery } from './queries/list-meetings.query.js';

describe('MeetingsController', () => {
  const user = { id: 'user-1', email: 'user@example.com' };
  const dto = {
    title: 'Планёрка',
    startsAt: new Date('2027-01-10T10:00:00Z'),
    endsAt: new Date('2027-01-10T11:00:00Z'),
  };
  const meeting = { id: 'meeting-1', description: null, ...dto };
  const commandBus = { execute: vi.fn() };
  const queryBus = { execute: vi.fn() };
  const controller = new MeetingsController(
    commandBus as unknown as CommandBus,
    queryBus as unknown as QueryBus,
  );

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('create отправляет команду от имени текущего пользователя', async () => {
    commandBus.execute.mockResolvedValue(meeting);

    await expect(controller.create(user, dto)).resolves.toEqual(meeting);
    expect(commandBus.execute).toHaveBeenCalledWith(
      new CreateMeetingCommand(user.id, dto),
    );
    expect(queryBus.execute).not.toHaveBeenCalled();
  });

  it('findAll отправляет только запрос списка', async () => {
    queryBus.execute.mockResolvedValue([meeting]);

    await expect(controller.findAll(user)).resolves.toEqual([meeting]);
    expect(queryBus.execute).toHaveBeenCalledWith(
      new ListMeetingsQuery(user.id),
    );
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it('findOne отправляет только запрос встречи', async () => {
    queryBus.execute.mockResolvedValue(meeting);

    await expect(controller.findOne(user, meeting.id)).resolves.toEqual(
      meeting,
    );
    expect(queryBus.execute).toHaveBeenCalledWith(
      new GetMeetingQuery(user.id, meeting.id),
    );
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it('findOne не скрывает NotFoundException', async () => {
    const error = new NotFoundException('Meeting not found');
    queryBus.execute.mockRejectedValue(error);

    await expect(controller.findOne(user, meeting.id)).rejects.toBe(error);
  });
});
