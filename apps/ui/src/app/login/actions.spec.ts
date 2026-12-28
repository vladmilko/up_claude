// @vitest-environment node
import { redirect } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveToken } from '@/lib/session';
import { login } from './actions';

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/session', () => ({
  BACKEND_URL: 'http://api.test',
  saveToken: vi.fn(),
}));

const respond = (response: Response) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const submit = () =>
  login({}, form({ email: ' A@B.ru ', password: 'password1' }));

const unavailable = {
  formError: 'Сервис временно недоступен. Попробуйте ещё раз.',
};

describe('login', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves the token and redirects home', async () => {
    respond(Response.json({ accessToken: 'abc' }));

    await submit();

    expect(fetch).toHaveBeenCalledWith(
      'http://api.test/auth/login',
      expect.objectContaining({
        body: JSON.stringify({ email: 'a@b.ru', password: 'password1' }),
      }),
    );
    expect(saveToken).toHaveBeenCalledWith('abc');
    expect(redirect).toHaveBeenCalledWith('/');
  });

  it('sends empty strings for missing fields', async () => {
    respond(new Response(null, { status: 401 }));

    await login({}, new FormData());

    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ email: '', password: '' }),
      }),
    );
  });

  it.each([400, 401])('hides the reason of status %i', async (status) => {
    respond(new Response(null, { status }));

    await expect(submit()).resolves.toEqual({
      formError: 'Неверный email или пароль',
    });
  });

  it.each([
    ['a server error', new Response(null, { status: 500 })],
    ['a broken body', new Response('oops')],
    ['a null body', Response.json(null)],
    ['a body without a token', Response.json({})],
  ])('reports %s as unavailable', async (_name, response) => {
    respond(response);

    await expect(submit()).resolves.toEqual(unavailable);
    expect(saveToken).not.toHaveBeenCalled();
  });

  it('reports an unreachable backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));

    await expect(submit()).resolves.toEqual(unavailable);
  });
});
