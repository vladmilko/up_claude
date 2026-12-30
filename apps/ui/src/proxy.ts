import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from './lib/session-cookie';

// Быстрая проверка наличия cookie. Действителен ли токен, решает backend:
// на 401 страница сама уводит на /login.
export function proxy(request: NextRequest) {
  return request.cookies.has(SESSION_COOKIE)
    ? NextResponse.next()
    : NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/', '/meetings/:path*'] };
