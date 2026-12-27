import { Controller, Get } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { GetHelloQuery } from './queries/get-hello.query.js';

@Controller()
export class AppController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  getHello(): Promise<string> {
    return this.queryBus.execute(new GetHelloQuery());
  }
}
