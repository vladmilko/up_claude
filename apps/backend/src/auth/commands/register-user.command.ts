import { Command } from '@nestjs/cqrs';
import type { AuthUser } from '../auth.types.js';

export class RegisterUserCommand extends Command<AuthUser> {
  constructor(
    readonly email: string,
    readonly password: string,
  ) {
    super();
  }
}
