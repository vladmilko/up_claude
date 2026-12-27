import type { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  const getOrThrow = vi.fn(() => 'postgresql://user:pass@localhost:1/db');
  const createService = () =>
    new PrismaService({ getOrThrow } as unknown as ConfigService);

  it('берёт строку подключения из DATABASE_URL', () => {
    createService();

    expect(getOrThrow).toHaveBeenCalledWith('DATABASE_URL');
  });

  it('подключается при старте модуля и отключается при остановке', async () => {
    const service = createService();
    const connect = vi.spyOn(service, '$connect').mockResolvedValue();
    const disconnect = vi.spyOn(service, '$disconnect').mockResolvedValue();

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
