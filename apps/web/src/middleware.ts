import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function isJwtValid(token: string | undefined): boolean {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64Url = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64Url.length % 4)) % 4;
    const padded = base64Url + '='.repeat(padLength);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (!payload.exp) return true;
    return payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken = request.cookies.get('liftup_access_token')?.value;
  const refreshToken = request.cookies.get('liftup_refresh_token')?.value;
  const hasValidAccessToken = isJwtValid(accessToken);
  const hasSession = hasValidAccessToken || Boolean(refreshToken);

  const isAuthRoute = pathname === '/login' || pathname === '/register';
  const isWelcomeRoute = pathname === '/';
  const hasAuthReason = Boolean(request.nextUrl.searchParams.get('reason'));
  const protectedPrefixes = [
    '/dashboard',
    '/workouts',
    '/meals',
    '/progress',
    '/history',
    '/exercises',
    '/foods',
    '/calendar',
    '/settings',
  ];
  const isProtectedRoute = protectedPrefixes.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  // Skip the "Get Started" landing page when the user already has a session
  if (isWelcomeRoute && hasSession) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Only auto-redirect away from /login or /register when an unexpired access token is present.
  // Never bounce /login back to /dashboard on an expired access token or unverified refresh cookie alone.
  if (isAuthRoute && hasValidAccessToken && !hasAuthReason) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Only redirect to login if neither valid access token nor refresh token cookie exists
  if (isProtectedRoute && !hasSession) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/dashboard/:path*',
    '/workouts/:path*',
    '/meals/:path*',
    '/progress/:path*',
    '/history/:path*',
    '/exercises/:path*',
    '/foods/:path*',
    '/calendar/:path*',
    '/settings/:path*',
    '/login',
    '/register',
  ],
};
