// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { config, proxy } from './proxy';

const request = (cookie?: string) =>
  new NextRequest('http://localhost:3000/', {
    headers: cookie ? { cookie } : {},
  });

describe('proxy', () => {
  it('guards only the home page', () => {
    expect(config.matcher).toBe('/');
  });

  it('lets a request with the session cookie through', () => {
    const response = proxy(request('access_token=abc'));

    expect(response.headers.get('location')).toBeNull();
  });

  it('redirects to /login without the cookie', () => {
    const response = proxy(request());

    expect(response.headers.get('location')).toBe(
      'http://localhost:3000/login',
    );
  });
});
