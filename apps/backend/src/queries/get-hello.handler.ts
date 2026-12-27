import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { GetHelloQuery } from './get-hello.query.js';

@QueryHandler(GetHelloQuery)
export class GetHelloHandler implements IQueryHandler<GetHelloQuery> {
  async execute(): Promise<string> {
    return 'Hello World!';
  }
}
