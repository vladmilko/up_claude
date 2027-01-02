// @vitest-environment node
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestBackend } from '@/lib/backend';
import { readToken } from '@/lib/session';
import { createMeeting } from './actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect ${url}`);
  }),
}));
vi.mock('@/lib/backend', () => ({ requestBackend: vi.fn() }));
vi.mock('@/lib/session', () => ({ readToken: vi.fn() }));

const fields = {
  title: '  Планёрка ',
  description: 'Итоги недели',
  startsAt: '2027-01-10T07:00:00.000Z',
  endsAt: '2027-01-10T08:00:00.000Z',
};

function submit(override: Partial<typeof fields> = {}) {
  const formData = new FormData();
  Object.entries({ ...fields, ...override }).forEach(([name, value]) =>
    formData.set(name, value),
  );
  return createMeeting({}, formData);
}

describe('createMeeting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readToken).mockResolvedValue('abc');
    vi.mocked(requestBackend).mockResolvedValue(
      Response.json({ id: 'm1' }, { status: 201 }),
    );
  });

  it('creates the meeting and opens its page', async () => {
    await expect(submit()).rejects.toThrow('redirect /meetings/m1');

    expect(requestBackend).toHaveBeenCalledWith('/meetings', 'abc', {
      method: 'POST',
      body: { ...fields, title: 'Планёрка' },
    });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('leaves out an empty description', async () => {
    await expect(submit({ description: '' })).rejects.toThrow('redirect');

    expect(vi.mocked(requestBackend).mock.calls[0][2]?.body).not.toHaveProperty(
      'description',
      '',
    );
  });

  // Браузер передаёт переносы как CRLF: иначе предел длины у backend другой.
  it('restores the line breaks of the description', async () => {
    await expect(submit({ description: 'а\r\nб\r\nв' })).rejects.toThrow(
      'redirect',
    );

    expect(vi.mocked(requestBackend).mock.calls[0][2]?.body).toMatchObject({
      description: 'а\nб\nв',
    });
  });

  // Server Action можно вызвать и мимо формы: проверит backend.
  it('sends missing fields as empty', async () => {
    await expect(createMeeting({}, new FormData())).rejects.toThrow('redirect');

    expect(requestBackend).toHaveBeenCalledWith('/meetings', 'abc', {
      method: 'POST',
      body: { title: '', description: undefined, startsAt: '', endsAt: '' },
    });
  });

  it.each([
    ['there is no token', undefined],
    ['the token is rejected', 'abc'],
  ])('redirects to login when %s', async (_name, token) => {
    vi.mocked(readToken).mockResolvedValue(token);
    vi.mocked(requestBackend).mockResolvedValue(
      new Response(null, { status: 401 }),
    );

    await expect(submit()).rejects.toThrow('redirect /login');
    expect(redirect).toHaveBeenCalledWith('/login');
  });

  it.each([
    [
      'rejects the data',
      new Response(null, { status: 400 }),
      'Проверьте поля: встреча с такими данными не принята.',
    ],
    [
      'fails',
      new Response(null, { status: 500 }),
      'Сервис временно недоступен. Попробуйте ещё раз.',
    ],
    ['is unreachable', null, 'Сервис временно недоступен. Попробуйте ещё раз.'],
    [
      'answers with garbage',
      new Response('<html>', { status: 201 }),
      'Сервис временно недоступен. Попробуйте ещё раз.',
    ],
  ])('reports when the backend %s', async (_name, response, formError) => {
    vi.mocked(requestBackend).mockResolvedValue(response);

    await expect(submit()).resolves.toEqual({ formError });
  });
});
