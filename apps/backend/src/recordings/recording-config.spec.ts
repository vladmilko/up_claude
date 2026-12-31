import type { ConfigService } from '@nestjs/config';
import { maxRecordingSize } from './recording-config.js';

const config = (value?: string) =>
  ({ get: () => value }) as unknown as ConfigService;

describe('maxRecordingSize', () => {
  it.each([undefined, ''])('по умолчанию 1 ГБ (%j)', (value) => {
    expect(maxRecordingSize(config(value))).toBe(1_073_741_824);
  });

  it('берётся из настройки', () => {
    expect(maxRecordingSize(config('2048'))).toBe(2048);
  });

  it.each(['1GB', '0', '-1', '1.5'])('не принимает %s', (value) => {
    expect(() => maxRecordingSize(config(value))).toThrow(
      'RECORDING_MAX_SIZE_BYTES',
    );
  });
});
