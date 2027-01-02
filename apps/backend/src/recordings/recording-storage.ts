import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Проверяется в начале передачи: долгой загрузке срок не мешает.
const UPLOAD_URL_TTL_SECONDS = 60 * 60;

// Ссылка должна пережить прослушивание длинной записи.
const READ_URL_TTL_SECONDS = 4 * 60 * 60;

/** Объекты записей в S3-совместимом хранилище. */
@Injectable()
export class RecordingStorage implements OnModuleDestroy {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    this.bucket = config.get<string>('S3_BUCKET') || 'recordings';
    this.client = new S3Client({
      // Этот же адрес попадает в подписанные ссылки для браузера.
      endpoint: config.getOrThrow<string>('S3_ENDPOINT'),
      region: config.get<string>('S3_REGION') || 'us-east-1',
      forcePathStyle: true,
      // Иначе в ссылку попадает контрольная сумма пустого тела.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY_ID'),
        secretAccessKey: config.getOrThrow<string>('S3_SECRET_ACCESS_KEY'),
      },
    });
  }

  /**
   * Ссылка на PUT файла ровно этих типа и размера и только в свободный ключ
   * (`If-None-Match: *`): иначе подпись не сойдётся. См. ADR 0002.
   */
  createUploadUrl(
    key: string,
    contentType: string,
    size: number,
  ): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: size,
        IfNoneMatch: '*',
      }),
      {
        expiresIn: UPLOAD_URL_TTL_SECONDS,
        signableHeaders: new Set([
          'content-type',
          'content-length',
          'if-none-match',
        ]),
      },
    );
  }

  createPlaybackUrl(key: string): Promise<string> {
    return this.createReadUrl(key);
  }

  /** По этой ссылке браузер сохраняет файл под `fileName`, а не открывает его. */
  createDownloadUrl(key: string, fileName: string): Promise<string> {
    // RFC 8187: `encodeURIComponent` оставляет `'()*`, а в `filename*` им нельзя.
    const encoded = encodeURIComponent(fileName).replace(
      /['()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return this.createReadUrl(key, `attachment; filename*=UTF-8''${encoded}`);
  }

  private createReadUrl(key: string, disposition?: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: disposition,
      }),
      { expiresIn: READ_URL_TTL_SECONDS },
    );
  }

  /** `null` — объекта нет. */
  async findSize(key: string): Promise<number | null> {
    try {
      const head = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return head.ContentLength ?? null;
    } catch (error) {
      if (error instanceof NotFound) return null;
      throw error;
    }
  }

  /** Ключи всех объектов бакета, постранично. */
  async *listKeys(): AsyncGenerator<string[]> {
    let token: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          ContinuationToken: token,
        }),
      );
      yield (page.Contents ?? []).map(({ Key }) => Key!);
      token = page.NextContinuationToken;
    } while (token);
  }

  /** Отсутствие объекта ошибкой не считается. */
  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  onModuleDestroy() {
    this.client.destroy();
  }
}
