import { Test, TestingModule } from '@nestjs/testing';
import { CqrsModule } from '@nestjs/cqrs';
import { AppController } from './app.controller.js';
import { GetHelloHandler } from './queries/get-hello.handler.js';

describe('AppController', () => {
  let moduleRef: TestingModule;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [CqrsModule.forRoot()],
      controllers: [AppController],
      providers: [GetHelloHandler],
    }).compile();
    await moduleRef.init();
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  describe('root', () => {
    it('should return "Hello World!"', async () => {
      await expect(moduleRef.get(AppController).getHello()).resolves.toBe(
        'Hello World!',
      );
    });
  });
});
