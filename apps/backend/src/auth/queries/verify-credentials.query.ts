import { Query } from '@nestjs/cqrs';
import type { AuthUser } from '../auth.types.js';

export class VerifyCredentialsQuery extends Query<AuthUser> {
  constructor(
    readonly email: string,
    readonly password: string,
  ) {
    super();
  }
}
