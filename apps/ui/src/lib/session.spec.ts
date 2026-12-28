// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearToken, emailFromToken, readToken, saveToken } from './session';

const store = { set: vi.fn(), get: vi.fn(), delete: vi.fn() };

vi.mock('next/headers', () => ({ cookies: async () => store }));

const token = (payload: unknown) =>
  `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.sign`;

describe('session', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('saves the token in an httpOnly cookie', async () => {
    await saveToken('abc');

    expect(store.set).toHaveBeenCalledWith('access_token', 'abc', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 3600,
    });
  });

  it('reads the token', async () => {
    store.get.mockReturnValue({ value: 'abc' });

    await expect(readToken()).resolves.toBe('abc');
  });

  it('returns undefined without the cookie', async () => {
    store.get.mockReturnValue(undefined);

    await expect(readToken()).resolves.toBeUndefined();
  });

  it('deletes the cookie', async () => {
    await clearToken();

    expect(store.delete).toHaveBeenCalledWith('access_token');
  });

  it('takes the backend URL from BACKEND_URL', async () => {
    vi.stubEnv('BACKEND_URL', 'http://api.test');
    vi.resetModules();

    await expect(import('./session')).resolves.toMatchObject({
      BACKEND_URL: 'http://api.test',
    });
  });

  it('reads the email from the token payload', () => {
    expect(emailFromToken(token({ email: 'a@b.ru' }))).toBe('a@b.ru');
  });

  it.each([token({ email: 1 }), token(null), 'garbage'])(
    'returns null for %s',
    (value) => {
      expect(emailFromToken(value)).toBeNull();
    },
  );
});
