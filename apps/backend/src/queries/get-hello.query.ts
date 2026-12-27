import { Query } from '@nestjs/cqrs';

export class GetHelloQuery extends Query<string> {}
