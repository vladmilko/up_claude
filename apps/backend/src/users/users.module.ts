import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CreateUserHandler } from './commands/create-user.handler.js';
import { FindUserByEmailHandler } from './queries/find-user-by-email.handler.js';

// Ничего не экспортирует: другие модули обращаются только через шины CQRS.
@Module({
  imports: [PrismaModule],
  providers: [CreateUserHandler, FindUserByEmailHandler],
})
export class UsersModule {}
