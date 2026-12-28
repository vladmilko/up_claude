import { Query } from '@nestjs/cqrs';
import type { UserCredentials } from '../user.types.js';

export class FindUserByEmailQuery extends Query<UserCredentials | null> {
  constructor(readonly email: string) {
    super();
  }
}
