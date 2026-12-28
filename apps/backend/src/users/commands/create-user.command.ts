import { Command } from '@nestjs/cqrs';
import type { User } from '../user.types.js';

/** Пароль сюда не попадает: хеширует его вызывающая сторона. */
export class CreateUserCommand extends Command<User> {
  constructor(
    readonly email: string,
    readonly passwordHash: string,
  ) {
    super();
  }
}
