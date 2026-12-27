import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';

describe('JwtAuthGuard', () => {
  const verifyAsync = vi.fn();
  const guard = new JwtAuthGuard({ verifyAsync } as unknown as JwtService);

  const createRequest = (authorization?: string) => ({
    headers: { authorization },
    user: undefined as unknown,
  });
  const contextFor = (request: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    vi.resetAllMocks();
    verifyAsync.mockResolvedValue({ sub: 'id-1', email: 'user@example.com' });
  });

  it('пропускает действующий токен и кладёт пользователя в запрос', async () => {
    const request = createRequest('Bearer token');

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(verifyAsync).toHaveBeenCalledWith('token', {
      algorithms: ['HS256'],
    });
    expect(request.user).toEqual({ id: 'id-1', email: 'user@example.com' });
  });

  it.each([undefined, '', 'Bearer', 'Basic token'])(
    'отклоняет заголовок %j, не проверяя токен',
    async (header) => {
      await expect(
        guard.canActivate(contextFor(createRequest(header))),
      ).rejects.toThrow(UnauthorizedException);
      expect(verifyAsync).not.toHaveBeenCalled();
    },
  );

  it('отклоняет токен, не прошедший проверку', async () => {
    verifyAsync.mockRejectedValue(new Error('jwt expired'));

    await expect(
      guard.canActivate(contextFor(createRequest('Bearer token'))),
    ).rejects.toThrow(UnauthorizedException);
  });

  it.each([{ email: 'user@example.com' }, { sub: 'id-1' }])(
    'отклоняет токен без нужных claims: %j',
    async (claims) => {
      verifyAsync.mockResolvedValue(claims);

      await expect(
        guard.canActivate(contextFor(createRequest('Bearer token'))),
      ).rejects.toThrow(UnauthorizedException);
    },
  );
});
