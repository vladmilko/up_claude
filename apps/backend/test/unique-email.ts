import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';

/** Свой email на каждый вызов. По префиксу прогона его потом удаляют. */
export const uniqueEmail = () =>
  `${inject('emailPrefix')}${randomUUID()}@example.com`;
