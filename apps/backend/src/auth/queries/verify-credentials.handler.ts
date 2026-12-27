import { UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser } from '../auth.types.js';
import { VerifyCredentialsQuery } from './verify-credentials.query.js';

@QueryHandler(VerifyCredentialsQuery)
export class VerifyCredentialsHandler implements IQueryHandler<VerifyCredentialsQuery> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute({
    email,
    password,
  }: VerifyCredentialsQuery): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { email } });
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
