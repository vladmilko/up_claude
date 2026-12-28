import { UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { QueryBus, QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { FindUserByEmailQuery } from '../../users/queries/find-user-by-email.query.js';
import type { AuthUser } from '../auth.types.js';
import { VerifyCredentialsQuery } from './verify-credentials.query.js';

@QueryHandler(VerifyCredentialsQuery)
export class VerifyCredentialsHandler implements IQueryHandler<VerifyCredentialsQuery> {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute({
    email,
    password,
  }: VerifyCredentialsQuery): Promise<AuthUser> {
    const user = await this.queryBus.execute(new FindUserByEmailQuery(email));
    // Для неизвестного email verify() проверяет фиктивный хеш, чтобы время
    // ответа не выдавало, какие адреса зарегистрированы.
    const valid = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { id: user.id, email: user.email };
  }
}
