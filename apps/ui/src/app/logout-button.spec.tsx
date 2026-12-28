import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { logout } from './actions';
import { LogoutButton } from './logout-button';

vi.mock('./actions', () => ({ logout: vi.fn() }));

describe('LogoutButton', () => {
  it('calls logout and shows the pending state', async () => {
    let finish = () => {};
    vi.mocked(logout).mockReturnValue(
      new Promise<never>((resolve) => {
        finish = resolve as () => void;
      }),
    );
    render(<LogoutButton />);
    const button = screen.getByRole('button', { name: 'Выйти' });

    await userEvent.click(button);

    expect(logout).toHaveBeenCalled();
    expect(button.getAttribute('data-pending')).toBe('true');
    await act(async () => finish());
  });
});
