import type { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants.js';
import { CurrentUser } from './current-user.decorator.js';

describe('CurrentUser', () => {
  it('returns the user of the request', () => {
    class Probe {
      handler(@CurrentUser() _user: unknown) {}
    }
    const [{ factory }] = Object.values<{
      factory: (data: unknown, context: ExecutionContext) => unknown;
    }>(Reflect.getMetadata(ROUTE_ARGS_METADATA, Probe, 'handler'));
    const user = { id: 'user-id', email: 'user@example.com' };
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as ExecutionContext;

    expect(factory(undefined, context)).toBe(user);
  });
});
