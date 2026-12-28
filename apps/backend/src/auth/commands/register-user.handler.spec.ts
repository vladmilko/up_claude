import { ConflictException } from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import type { CommandBus } from '@nestjs/cqrs';
import { CreateUserCommand } from '../../users/commands/create-user.command.js';
import { RegisterUserCommand } from './register-user.command.js';
import { RegisterUserHandler } from './register-user.handler.js';

describe('RegisterUserHandler', () => {
  const execute = vi.fn();
  const hash = vi.fn();
  const handler = new RegisterUserHandler(
    { execute } as unknown as CommandBus,
    { hash } as unknown as PasswordHasher,
  );
  const command = new RegisterUserCommand('user@example.com', 'password123');

  beforeEach(() => {
    vi.resetAllMocks();
    hash.mockResolvedValue('hashed');
  });

  it('отдаёт на создание хеш вместо пароля и возвращает пользователя', async () => {
    const user = { id: 'id-1', email: command.email };
    execute.mockResolvedValue(user);

    await expect(handler.execute(command)).resolves.toEqual(user);
    expect(hash).toHaveBeenCalledWith('password123');
    expect(execute).toHaveBeenCalledWith(
      new CreateUserCommand(command.email, 'hashed'),
    );
  });

  it('не скрывает ошибку создания пользователя', async () => {
    const error = new ConflictException('Email already registered');
    execute.mockRejectedValue(error);

    await expect(handler.execute(command)).rejects.toBe(error);
  });
});
