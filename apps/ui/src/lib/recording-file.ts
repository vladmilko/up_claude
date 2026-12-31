// Без `server-only`: этим пользуется браузер до передачи файла.

// Тип по расширению — на случай, когда система сообщает пустой.
const TYPE_BY_EXTENSION: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

// Совпадает со списком на backend (recordings.schemas.ts).
const CONTENT_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/vnd.wave',
  'audio/ogg',
  'video/ogg',
  'application/ogg',
  'video/mp4',
  'video/webm',
  'audio/webm',
]);

export const FORMATS = 'MP3, M4A, WAV, OGG, MP4 или WebM';

export const ACCEPT = Object.keys(TYPE_BY_EXTENSION)
  .map((extension) => `.${extension}`)
  .join(',');

const UNITS = ['Б', 'КБ', 'МБ', 'ГБ'];
const number = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 1,
  useGrouping: false,
});

export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${number.format(value)} ${UNITS[unit]}`;
}

/** Тип, под которым передавать файл, или причина отказа. */
export function checkFile(
  file: File,
  maxSizeBytes: number,
): { contentType: string } | { error: string } {
  const extension = file.name.split('.').pop()!.toLowerCase();
  const contentType = file.type || TYPE_BY_EXTENSION[extension];
  if (!CONTENT_TYPES.has(contentType)) {
    return { error: `Неподходящий формат. Выберите ${FORMATS}.` };
  }
  if (file.size === 0) return { error: 'Файл пуст.' };
  if (file.size > maxSizeBytes) {
    return { error: `Файл больше ${formatSize(maxSizeBytes)}.` };
  }
  return { contentType };
}
