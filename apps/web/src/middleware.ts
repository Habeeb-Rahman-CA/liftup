import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken = request.cookies.get('liftup_access_token')?.value;
  const refreshToken = request.cookies.get('liftup_refresh_token')?.value;
  const hasSession = Boolean(accessToken || refreshToken);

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

  // If user is already authenticated and visits login/register (without an explicit expiry reason), redirect to dashboard
  if (isAuthRoute && hasSession && !hasAuthReason) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Only redirect to login if neither access token nor refresh token cookie exists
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
