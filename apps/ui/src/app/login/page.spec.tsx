import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LoginPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ bfcacheId: '1' }),
}));
vi.mock('./actions', () => ({ login: vi.fn() }));

describe('LoginPage', () => {
  it('shows the login form', () => {
    render(<LoginPage />);

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
  });
});
