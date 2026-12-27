import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthenticatedRequest } from './auth.types.js';

/** Пропускает только запросы с действующим `Authorization: Bearer <JWT>`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthorizedException();
    }

    const { sub, email } = await this.verify(token);
    if (typeof sub !== 'string' || typeof email !== 'string') {
      throw new UnauthorizedException();
    }
    request.user = { id: sub, email };
    return true;
  }

  private async verify(token: string): Promise<Record<string, unknown>> {
    try {
      return await this.jwtService.verifyAsync(token, {
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException();
    }
  }
}
