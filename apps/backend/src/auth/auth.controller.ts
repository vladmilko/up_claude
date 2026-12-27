import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  loginSchema,
  registerSchema,
  type LoginDto,
  type RegisterDto,
} from './auth.schemas.js';
import { RegisterUserCommand } from './commands/register-user.command.js';
import { VerifyCredentialsQuery } from './queries/verify-credentials.query.js';
import { TokenService } from './token.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly tokenService: TokenService,
  ) {}

  @Post('register')
  async register(
    @Body({ schema: registerSchema }) { email, password }: RegisterDto,
  ) {
    const user = await this.commandBus.execute(
      new RegisterUserCommand(email, password),
    );
    return this.tokenService.issue(user);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body({ schema: loginSchema }) { email, password }: LoginDto) {
    const user = await this.queryBus.execute(
      new VerifyCredentialsQuery(email, password),
    );
    return this.tokenService.issue(user);
  }
}
