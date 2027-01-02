import { describe, expect, it, vi } from 'vitest';
import { focusWhenReachable } from './focus-when-reachable';

const frames = () => new Promise((resolve) => setTimeout(resolve, 50));

describe('focusWhenReachable', () => {
  it('waits until the page stops being inert', async () => {
    const page = document.body.appendChild(document.createElement('div'));
    const target = page.appendChild(document.createElement('button'));
    page.setAttribute('inert', '');
    const focus = vi.spyOn(target, 'focus');

    focusWhenReachable(target);
    await frames();
    expect(focus).not.toHaveBeenCalled();
    page.removeAttribute('inert');

    await vi.waitFor(() => expect(document.activeElement).toBe(target));
    page.remove();
  });
});
