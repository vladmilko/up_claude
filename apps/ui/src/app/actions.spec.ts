// @vitest-environment node
import { redirect } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import { clearToken } from '@/lib/session';
import { logout } from './actions';

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/session', () => ({ clearToken: vi.fn() }));

describe('logout', () => {
  it('clears the token and redirects to /login', async () => {
    await logout();

    expect(clearToken).toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith('/login');
  });
});
