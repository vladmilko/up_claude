import { Query } from '@nestjs/cqrs';
import type { RecordingState } from '../recording.types.js';

export class GetRecordingQuery extends Query<RecordingState> {
  constructor(
    readonly ownerId: string,
    readonly meetingId: string,
  ) {
    super();
  }
}
