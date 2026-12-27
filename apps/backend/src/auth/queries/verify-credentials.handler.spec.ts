import { UnauthorizedException } from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { VerifyCredentialsHandler } from './verify-credentials.handler.js';
import { VerifyCredentialsQuery } from './verify-credentials.query.js';

describe('VerifyCredentialsHandler', () => {
  const findUnique = vi.fn();
  const verify = vi.fn();
  // Методов записи у мока нет: запрос не должен менять базу.
  const handler = new VerifyCredentialsHandler(
    { user: { findUnique } } as unknown as PrismaService,
    { verify } as unknown as PasswordHasher,
  );
  const query = new VerifyCredentialsQuery('user@example.com', 'password123');
  const user = { id: 'id-1', email: query.email, passwordHash: 'hashed' };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('возвращает пользователя без хеша', async () => {
    findUnique.mockResolvedValue(user);
    verify.mockResolvedValue(true);

    await expect(handler.execute(query)).resolves.toEqual({
      id: 'id-1',
      email: query.email,
    });
    expect(verify).toHaveBeenCalledWith('password123', 'hashed');
  });

  it('отклоняет неверный пароль', async () => {
    findUnique.mockResolvedValue(user);
    verify.mockResolvedValue(false);

    await expect(handler.execute(query)).rejects.toThrow(UnauthorizedException);
  });

  it('для неизвестного email всё равно проверяет пароль и отклоняет', async () => {
    findUnique.mockResolvedValue(null);
    verify.mockResolvedValue(false);

    await expect(handler.execute(query)).rejects.toThrow(UnauthorizedException);
    expect(verify).toHaveBeenCalledWith('password123', undefined);
  });
});
