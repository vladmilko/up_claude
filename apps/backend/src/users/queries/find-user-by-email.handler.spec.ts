import type { PrismaService } from '../../prisma/prisma.service.js';
import { FindUserByEmailHandler } from './find-user-by-email.handler.js';
import { FindUserByEmailQuery } from './find-user-by-email.query.js';

describe('FindUserByEmailHandler', () => {
  const findUnique = vi.fn();
  // Методов записи у мока нет: запрос не должен менять базу.
  const handler = new FindUserByEmailHandler({
    user: { findUnique },
  } as unknown as PrismaService);
  const query = new FindUserByEmailQuery('user@example.com');

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('ищет по email и берёт только нужные поля', async () => {
    const user = { id: 'id-1', email: query.email, passwordHash: 'hashed' };
    findUnique.mockResolvedValue(user);

    await expect(handler.execute(query)).resolves.toEqual(user);
    expect(findUnique).toHaveBeenCalledWith({
      where: { email: query.email },
      select: { id: true, email: true, passwordHash: true },
    });
  });

  it('возвращает null, если пользователя нет', async () => {
    findUnique.mockResolvedValue(null);

    await expect(handler.execute(query)).resolves.toBeNull();
  });
});
