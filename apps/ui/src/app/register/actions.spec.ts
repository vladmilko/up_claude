// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveToken } from '@/lib/session';
import { register } from './actions';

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
  register({}, form({ email: ' A@B.ru ', password: 'password1' }));

const unavailable = {
  formError: 'Сервис временно недоступен. Попробуйте ещё раз.',
};

describe('register', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves the token and returns the email', async () => {
    respond(Response.json({ accessToken: 'abc' }));

    await expect(submit()).resolves.toEqual({ registeredEmail: 'a@b.ru' });
    expect(saveToken).toHaveBeenCalledWith('abc');
  });

  it('sends empty strings for missing fields', async () => {
    respond(new Response(null, { status: 500 }));

    await register({}, new FormData());

    expect(fetch).toHaveBeenCalledWith(
      'http://api.test/auth/register',
      expect.objectContaining({
        body: JSON.stringify({ email: '', password: '' }),
      }),
    );
  });

  it('reports a taken email', async () => {
    respond(new Response(null, { status: 409 }));

    await expect(submit()).resolves.toEqual({
      fieldErrors: { email: 'Этот email уже зарегистрирован' },
    });
  });

  it('maps validation messages to fields', async () => {
    respond(
      Response.json(
        { message: ['email: Invalid', 'password: Too short'] },
        { status: 400 },
      ),
    );

    await expect(submit()).resolves.toEqual({
      fieldErrors: {
        email: 'Введите корректный email',
        password: 'Пароль: от 8 до 128 символов',
      },
    });
  });

  it.each([
    ['unknown messages', Response.json({ message: ['x'] }, { status: 400 })],
    ['a broken body', new Response('oops', { status: 400 })],
  ])('returns a form error for %s', async (_name, response) => {
    respond(response);

    await expect(submit()).resolves.toEqual({
      formError: 'Проверьте email и пароль.',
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
