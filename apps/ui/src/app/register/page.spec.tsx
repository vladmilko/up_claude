import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RegisterPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ bfcacheId: '1' }),
}));
vi.mock('./actions', () => ({ register: vi.fn() }));

describe('RegisterPage', () => {
  it('shows the registration form', () => {
    render(<RegisterPage />);

    expect(
      screen.getByRole('heading', { name: 'Создайте аккаунт' }),
    ).toBeTruthy();
  });
});
