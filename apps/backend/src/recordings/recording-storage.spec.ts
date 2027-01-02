import {
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { RecordingStorage } from './recording-storage.js';

const env: Record<string, string> = {
  S3_ENDPOINT: 'http://storage.test:8333',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret',
};
const config = {
  get: (name: string) => env[name],
  getOrThrow: (name: string) => env[name],
} as unknown as ConfigService;

describe('RecordingStorage', () => {
  const send = vi.spyOn(S3Client.prototype, 'send') as unknown as ReturnType<
    typeof vi.fn
  >;
  const storage = new RecordingStorage(config);

  beforeEach(() => {
    send.mockReset();
  });

  afterAll(() => {
    storage.onModuleDestroy();
    vi.restoreAllMocks();
  });

  it('подписывает ссылку на загрузку вместе с типом, размером и условием', async () => {
    const url = new URL(
      await storage.createUploadUrl('meeting/file', 'audio/mpeg', 5),
    );

    expect(url.origin).toBe('http://storage.test:8333');
    expect(url.pathname).toBe('/recordings/meeting/file');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe(
      'content-length;content-type;host;if-none-match',
    );
    expect(url.searchParams.get('X-Amz-Expires')).toBe('3600');
    // Контрольная сумма пустого тела сломала бы загрузку.
    expect(url.search).not.toContain('checksum');
  });

  it('подписывает ссылку на проигрывание на 4 часа', async () => {
    const url = new URL(await storage.createPlaybackUrl('meeting/file'));

    expect(url.pathname).toBe('/recordings/meeting/file');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('14400');
    expect(url.searchParams.has('response-content-disposition')).toBe(false);
  });

  it('подписывает ссылку на скачивание под исходным именем', async () => {
    const url = new URL(
      await storage.createDownloadUrl('meeting/file', "Я (1)'*.mp3"),
    );

    expect(url.searchParams.get('X-Amz-Expires')).toBe('14400');
    expect(url.searchParams.get('response-content-disposition')).toBe(
      "attachment; filename*=UTF-8''%D0%AF%20%281%29%27%2A.mp3",
    );
  });

  it('возвращает размер объекта', async () => {
    send.mockResolvedValue({ ContentLength: 5 });

    await expect(storage.findSize('a')).resolves.toBe(5);
    expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand);
  });

  it.each([
    [
      'объекта нет',
      () =>
        send.mockRejectedValue(new NotFound({ message: '', $metadata: {} })),
    ],
    ['размер не сообщён', () => send.mockResolvedValue({})],
  ])('возвращает null: %s', async (_name, arrange) => {
    arrange();

    await expect(storage.findSize('a')).resolves.toBeNull();
  });

  it('не скрывает ошибки хранилища', async () => {
    send.mockRejectedValue(new Error('down'));

    await expect(storage.findSize('a')).rejects.toThrow('down');
  });

  it('перечисляет ключи бакета по страницам', async () => {
    send
      .mockResolvedValueOnce({
        Contents: [{ Key: 'a' }, { Key: 'b' }],
        NextContinuationToken: 'next',
      })
      .mockResolvedValueOnce({ Contents: [{ Key: 'c' }] });

    const pages: string[][] = [];
    for await (const page of storage.listKeys()) pages.push(page);

    expect(pages).toEqual([['a', 'b'], ['c']]);
    const [first, second] = send.mock.calls.map(
      ([command]) => (command as ListObjectsV2Command).input,
    );
    expect(first).toEqual({ Bucket: 'recordings' });
    expect(second).toEqual({
      Bucket: 'recordings',
      ContinuationToken: 'next',
    });
  });

  it('в пустом бакете ключей нет', async () => {
    send.mockResolvedValue({});

    const pages: string[][] = [];
    for await (const page of storage.listKeys()) pages.push(page);

    expect(pages).toEqual([[]]);
  });

  it('удаляет объект', async () => {
    send.mockResolvedValue({});

    await storage.delete('meeting/file');

    const [command] = send.mock.calls[0] as [DeleteObjectCommand];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'recordings',
      Key: 'meeting/file',
    });
  });
});
