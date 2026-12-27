import type { PrismaService } from '../../prisma/prisma.service.js';
import { CreateMeetingCommand } from './create-meeting.command.js';
import { CreateMeetingHandler } from './create-meeting.handler.js';

describe('CreateMeetingHandler', () => {
  const create = vi.fn();
  const handler = new CreateMeetingHandler({
    meeting: { create },
  } as unknown as PrismaService);
  const data = {
    title: 'Планёрка',
    startsAt: new Date('2027-01-10T10:00:00Z'),
    endsAt: new Date('2027-01-10T11:00:00Z'),
  };
  const command = new CreateMeetingCommand('user-1', data);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('сохраняет встречу с владельцем и возвращает её', async () => {
    const meeting = { id: 'meeting-1', description: null, ...data };
    create.mockResolvedValue(meeting);

    await expect(handler.execute(command)).resolves.toMatchObject(meeting);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ ...data, ownerId: 'user-1' }),
      }),
    );
  });

  it('не скрывает ошибки базы', async () => {
    const error = new Error('connection lost');
    create.mockRejectedValue(error);

    await expect(handler.execute(command)).rejects.toBe(error);
  });
});
