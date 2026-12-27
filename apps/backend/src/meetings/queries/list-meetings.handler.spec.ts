import type { PrismaService } from '../../prisma/prisma.service.js';
import { ListMeetingsHandler } from './list-meetings.handler.js';
import { ListMeetingsQuery } from './list-meetings.query.js';

describe('ListMeetingsHandler', () => {
  const findMany = vi.fn();
  // Методов записи у мока нет: запрос не должен менять базу.
  const handler = new ListMeetingsHandler({
    meeting: { findMany },
  } as unknown as PrismaService);
  const query = new ListMeetingsQuery('user-1');

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('берёт только встречи владельца по возрастанию startsAt', async () => {
    const meeting = { id: 'meeting-1', title: 'Планёрка' };
    findMany.mockResolvedValue([meeting]);

    await expect(handler.execute(query)).resolves.toMatchObject([meeting]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ownerId: 'user-1' },
        orderBy: { startsAt: 'asc' },
      }),
    );
  });

  it('возвращает пустой список, если встреч нет', async () => {
    findMany.mockResolvedValue([]);

    await expect(handler.execute(query)).resolves.toEqual([]);
  });
});
