import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// В jsdom нет воспроизведения: плеер ставит запись на паузу, уходя с экрана.
// Spec-файлы с окружением node обходятся без DOM.
if (typeof HTMLMediaElement !== 'undefined') {
  HTMLMediaElement.prototype.pause = () => {};
}
