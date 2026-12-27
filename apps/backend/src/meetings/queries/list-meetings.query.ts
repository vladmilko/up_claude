import { Query } from '@nestjs/cqrs';
import type { Meeting } from '../meeting.types.js';

export class ListMeetingsQuery extends Query<Meeting[]> {
  constructor(readonly ownerId: string) {
    super();
  }
}
