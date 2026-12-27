import type { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AuthController } from './auth.controller.js';
import { RegisterUserCommand } from './commands/register-user.command.js';
import { VerifyCredentialsQuery } from './queries/verify-credentials.query.js';
import type { TokenService } from './token.service.js';

describe('AuthController', () => {
  const user = { id: 'id-1', email: 'user@example.com' };
  const dto = { email: user.email, password: 'password123' };
  const commandBus = { execute: vi.fn() };
  const queryBus = { execute: vi.fn() };
  const tokenService = { issue: vi.fn() };
  const controller = new AuthController(
    commandBus as unknown as CommandBus,
    queryBus as unknown as QueryBus,
    tokenService as unknown as TokenService,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    tokenService.issue.mockResolvedValue({ accessToken: 'token' });
  });

  it('register отправляет команду и выпускает токен', async () => {
    commandBus.execute.mockResolvedValue(user);

    await expect(controller.register(dto)).resolves.toEqual({
      accessToken: 'token',
    });
    expect(commandBus.execute).toHaveBeenCalledWith(
      new RegisterUserCommand(dto.email, dto.password),
    );
    expect(tokenService.issue).toHaveBeenCalledWith(user);
    expect(queryBus.execute).not.toHaveBeenCalled();
  });

  it('login отправляет только запрос и выпускает токен', async () => {
    queryBus.execute.mockResolvedValue(user);

    await expect(controller.login(dto)).resolves.toEqual({
      accessToken: 'token',
    });
    expect(queryBus.execute).toHaveBeenCalledWith(
      new VerifyCredentialsQuery(dto.email, dto.password),
    );
    expect(tokenService.issue).toHaveBeenCalledWith(user);
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it('не выпускает токен, если проверка не прошла', async () => {
    queryBus.execute.mockRejectedValue(new Error('invalid'));

    await expect(controller.login(dto)).rejects.toThrow('invalid');
    expect(tokenService.issue).not.toHaveBeenCalled();
  });
});
