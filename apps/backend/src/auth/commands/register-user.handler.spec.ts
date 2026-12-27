import { ConflictException } from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { RegisterUserCommand } from './register-user.command.js';
import { RegisterUserHandler } from './register-user.handler.js';

describe('RegisterUserHandler', () => {
  const create = vi.fn();
  const hash = vi.fn();
  const handler = new RegisterUserHandler(
    { user: { create } } as unknown as PrismaService,
    { hash } as unknown as PasswordHasher,
  );
  const command = new RegisterUserCommand('user@example.com', 'password123');

  beforeEach(() => {
    vi.resetAllMocks();
    hash.mockResolvedValue('hashed');
  });

  it('сохраняет хеш вместо пароля и возвращает пользователя без хеша', async () => {
    create.mockResolvedValue({
      id: 'id-1',
      email: command.email,
      passwordHash: 'hashed',
    });

    await expect(handler.execute(command)).resolves.toEqual({
      id: 'id-1',
      email: command.email,
    });
    expect(hash).toHaveBeenCalledWith('password123');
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
