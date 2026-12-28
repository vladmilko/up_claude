import { ConflictException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { CreateUserCommand } from './create-user.command.js';
import { CreateUserHandler } from './create-user.handler.js';

describe('CreateUserHandler', () => {
  const create = vi.fn();
  const handler = new CreateUserHandler({
    user: { create },
  } as unknown as PrismaService);
  const command = new CreateUserCommand('user@example.com', 'hashed');

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('сохраняет пользователя и возвращает его без хеша', async () => {
    create.mockResolvedValue({
      id: 'id-1',
      email: command.email,
      passwordHash: 'hashed',
    });

    await expect(handler.execute(command)).resolves.toEqual({
      id: 'id-1',
      email: command.email,
    });
    expect(create).toHaveBeenCalledWith({
      data: { email: command.email, passwordHash: 'hashed' },
    });
  });

  it('превращает нарушение уникальности в ConflictException', async () => {
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
  });

  it('не скрывает прочие ошибки базы', async () => {
    const error = new Error('connection lost');
    create.mockRejectedValue(error);

    await expect(handler.execute(command)).rejects.toBe(error);
  });
});
