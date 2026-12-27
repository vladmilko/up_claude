import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser } from './auth.types.js';

@Injectable()
export class TokenService {
  constructor(private readonly jwtService: JwtService) {}

  async issue({ id, email }: AuthUser): Promise<{ accessToken: string }> {
    return {
      accessToken: await this.jwtService.signAsync({ sub: id, email }),
    };
  }
}
