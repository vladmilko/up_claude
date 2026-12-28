import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RetryButton } from './retry-button';

const refresh = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

describe('RetryButton', () => {
  it('refreshes the route', async () => {
    render(<RetryButton />);

    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(refresh).toHaveBeenCalled();
  });
});
