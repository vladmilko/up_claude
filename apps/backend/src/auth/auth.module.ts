import { Module } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { RegisterUserHandler } from './commands/register-user.handler.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { VerifyCredentialsHandler } from './queries/verify-credentials.handler.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { algorithm: 'HS256', expiresIn: '1h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    RegisterUserHandler,
    VerifyCredentialsHandler,
    TokenService,
    JwtAuthGuard,
    { provide: PasswordHasher, useFactory: () => new PasswordHasher() },
  ],
  // Для защиты маршрутов в других модулях: @UseGuards(JwtAuthGuard).
  exports: [JwtModule, JwtAuthGuard],
})
export class AuthModule {}
