import type { PrismaService } from '../../prisma/prisma.service.js';
import type { RecordingStorage } from '../recording-storage.js';
import { CleanupRecordingsHandler } from './cleanup-recordings.handler.js';

describe('CleanupRecordingsHandler', () => {
  const recording = { findMany: vi.fn(), deleteMany: vi.fn() };
  const storage = { listKeys: vi.fn(), delete: vi.fn() };
  const handler = new CleanupRecordingsHandler(
    { recording } as unknown as PrismaService,
    storage as unknown as RecordingStorage,
  );

  /** `stale` — брошенные попытки, `known` — ключи, на которые есть строки. */
  function arrange({
    stale = [] as { id: string; objectKey: string }[],
    pages = [] as string[][],
    known = [] as string[],
  }) {
    recording.findMany.mockImplementation(({ where }) =>
      Promise.resolve(
        where.objectKey ? known.map((objectKey) => ({ objectKey })) : stale,
      ),
    );
    storage.listKeys.mockImplementation(async function* () {
      yield* pages;
    });
  }

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-02T12:00:00Z') });
    recording.deleteMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('удаляет неподтверждённые попытки старше 24 часов с объектами', async () => {
    arrange({ stale: [{ id: 'r1', objectKey: 'm/1' }] });

    await expect(handler.execute()).resolves.toEqual({
      attempts: 1,
      objects: 0,
    });

    expect(recording.findMany).toHaveBeenCalledWith({
      where: {
        uploadedAt: null,
        createdAt: { lt: new Date('2027-01-01T12:00:00Z') },
      },
    });
    // Условие на uploadedAt: попытку могли подтвердить после чтения.
    expect(recording.deleteMany).toHaveBeenCalledWith({
      where: { id: 'r1', uploadedAt: null },
    });
    expect(storage.delete).toHaveBeenCalledWith('m/1');
  });

  it('не трогает попытку, подтверждённую во время уборки', async () => {
    arrange({ stale: [{ id: 'r1', objectKey: 'm/1' }] });
    recording.deleteMany.mockResolvedValue({ count: 0 });

    await expect(handler.execute()).resolves.toEqual({
      attempts: 0,
      objects: 0,
    });

    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('удаляет объекты, на которые не ссылается ни одна строка', async () => {
    arrange({ pages: [['m/1', 'm/2'], []], known: ['m/1'] });

    await expect(handler.execute()).resolves.toEqual({
      attempts: 0,
      objects: 1,
    });

    expect(recording.findMany).toHaveBeenCalledWith({
      where: { objectKey: { in: ['m/1', 'm/2'] } },
      select: { objectKey: true },
    });
    expect(storage.delete.mock.calls).toEqual([['m/2']]);
  });
});
