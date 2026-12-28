import { PasswordHasher } from '@nestjs/authentication';
import { CommandBus, CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { CreateUserCommand } from '../../users/commands/create-user.command.js';
import type { AuthUser } from '../auth.types.js';
import { RegisterUserCommand } from './register-user.command.js';

@CommandHandler(RegisterUserCommand)
export class RegisterUserHandler implements ICommandHandler<RegisterUserCommand> {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute({ email, password }: RegisterUserCommand): Promise<AuthUser> {
    const passwordHash = await this.passwordHasher.hash(password);
    return this.commandBus.execute(new CreateUserCommand(email, passwordHash));
  }
}
