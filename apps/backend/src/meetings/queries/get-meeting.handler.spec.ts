import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { GetMeetingHandler } from './get-meeting.handler.js';
import { GetMeetingQuery } from './get-meeting.query.js';

describe('GetMeetingHandler', () => {
  const findFirst = vi.fn();
  const handler = new GetMeetingHandler({
    meeting: { findFirst },
  } as unknown as PrismaService);
  const query = new GetMeetingQuery('user-1', 'meeting-1');

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('ищет встречу по id среди встреч владельца', async () => {
    const meeting = { id: 'meeting-1', title: 'Планёрка' };
    findFirst.mockResolvedValue(meeting);

    await expect(handler.execute(query)).resolves.toMatchObject(meeting);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'meeting-1', ownerId: 'user-1' },
      }),
    );
  });

  it('бросает NotFoundException, если встречи нет', async () => {
    findFirst.mockResolvedValue(null);

    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });
});
