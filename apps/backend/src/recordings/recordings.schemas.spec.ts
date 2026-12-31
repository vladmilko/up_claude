import { startUploadSchema } from './recordings.schemas.js';

const file = { fileName: 'a.mp3', contentType: 'audio/mpeg', size: 1 };

describe('startUploadSchema', () => {
  it('принимает аудио и видео, сохраняя имя файла', () => {
    const named = { ...file, fileName: ' Запись встречи.mp3' };

    expect(startUploadSchema.parse(named)).toEqual(named);
  });

  it.each<[string, object]>([
    ['документ', { contentType: 'application/pdf' }],
    ['пустой файл', { size: 0 }],
    ['дробный размер', { size: 1.5 }],
    ['нет имени', { fileName: '' }],
    ['длинное имя', { fileName: 'a'.repeat(256) }],
  ])('отклоняет: %s', (_name, override) => {
    expect(startUploadSchema.safeParse({ ...file, ...override }).success).toBe(
      false,
    );
  });
});
