import { Query } from '@nestjs/cqrs';
import type { Meeting } from '../meeting.types.js';

export class GetMeetingQuery extends Query<Meeting> {
  constructor(
    readonly ownerId: string,
    readonly id: string,
  ) {
    super();
  }
}
