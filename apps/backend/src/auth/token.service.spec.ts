import type { JwtService } from '@nestjs/jwt';
import { TokenService } from './token.service.js';

describe('TokenService', () => {
  it('подписывает sub и email, не добавляя лишних полей', async () => {
    const signAsync = vi.fn().mockResolvedValue('token');
    const service = new TokenService({ signAsync } as unknown as JwtService);

    await expect(
      service.issue({ id: 'id-1', email: 'user@example.com' }),
    ).resolves.toEqual({ accessToken: 'token' });
    expect(signAsync).toHaveBeenCalledWith({
      sub: 'id-1',
      email: 'user@example.com',
    });
  });
});
