import { describe, expect, it } from 'vitest';
import { checkFile, formatSize } from './recording-file';

const file = (name: string, type: string, size = 5) =>
  ({ name, type, size }) as File;

describe('checkFile', () => {
  it.each([
    ['a.mp3', 'audio/mpeg'],
    ['a.m4a', 'audio/x-m4a'],
    ['a.wav', 'audio/wav'],
    ['a.ogg', 'video/ogg'],
    ['a.mp4', 'video/mp4'],
    ['a.webm', 'video/webm'],
  ])('accepts %s', (name, type) => {
    expect(checkFile(file(name, type), 100)).toEqual({ contentType: type });
  });

  // Не всякая система знает тип файла по расширению.
  it('guesses a missing type by the extension', () => {
    expect(checkFile(file('Встреча.M4A', ''), 100)).toEqual({
      contentType: 'audio/mp4',
    });
  });

  it.each([
    ['a document', file('a.pdf', 'application/pdf'), /формат/i],
    ['an unknown extension', file('a', ''), /формат/i],
    ['an empty file', file('a.mp3', 'audio/mpeg', 0), /пуст/i],
    ['a large file', file('a.mp3', 'audio/mpeg', 101), /больше 100 Б/],
  ])('rejects %s', (_name, rejected, message) => {
    expect(checkFile(rejected, 100)).toEqual({
      error: expect.stringMatching(message),
    });
  });
});

describe('formatSize', () => {
  it.each([
    [5, '5 Б'],
    [1536, '1,5 КБ'],
    [5 * 1024 ** 2, '5 МБ'],
    [1024 ** 3, '1 ГБ'],
    [2048 * 1024 ** 3, '2048 ГБ'],
  ])('formats %i', (bytes, expected) => {
    expect(formatSize(bytes).replace(/\s/g, ' ')).toBe(expected);
  });
});
