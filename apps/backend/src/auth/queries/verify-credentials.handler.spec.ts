import { UnauthorizedException } from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import type { QueryBus } from '@nestjs/cqrs';
import { FindUserByEmailQuery } from '../../users/queries/find-user-by-email.query.js';
import { VerifyCredentialsHandler } from './verify-credentials.handler.js';
import { VerifyCredentialsQuery } from './verify-credentials.query.js';

describe('VerifyCredentialsHandler', () => {
  const execute = vi.fn();
  const verify = vi.fn();
  // CommandBus обработчик не получает: запрос не может ничего изменить.
  const handler = new VerifyCredentialsHandler(
    { execute } as unknown as QueryBus,
    { verify } as unknown as PasswordHasher,
  );
  const query = new VerifyCredentialsQuery('user@example.com', 'password123');
  const user = { id: 'id-1', email: query.email, passwordHash: 'hashed' };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('возвращает пользователя без хеша', async () => {
    execute.mockResolvedValue(user);
    verify.mockResolvedValue(true);

    await expect(handler.execute(query)).resolves.toEqual({
      id: 'id-1',
      email: query.email,
    });
    expect(execute).toHaveBeenCalledWith(new FindUserByEmailQuery(query.email));
    expect(verify).toHaveBeenCalledWith('password123', 'hashed');
  });

  it('отклоняет неверный пароль', async () => {
    execute.mockResolvedValue(user);
    verify.mockResolvedValue(false);

    await expect(handler.execute(query)).rejects.toThrow(UnauthorizedException);
  });

  it('для неизвестного email всё равно проверяет пароль и отклоняет', async () => {
    execute.mockResolvedValue(null);
    verify.mockResolvedValue(false);

    await expect(handler.execute(query)).rejects.toThrow(UnauthorizedException);
    expect(verify).toHaveBeenCalledWith('password123', undefined);
  });
});
