import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken = request.cookies.get('liftup_access_token')?.value;
  const refreshToken = request.cookies.get('liftup_refresh_token')?.value;
  const hasSession = Boolean(accessToken || refreshToken);

  const isAuthRoute = pathname === '/login' || pathname === '/register';
  const protectedPrefixes = [
    '/dashboard',
    '/workouts',
    '/meals',
    '/progress',
    '/history',
    '/exercises',
    '/foods',
    '/settings',
  ];
  const isProtectedRoute = protectedPrefixes.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  // If user is already authenticated (or has a valid refresh token) and visits login/register, redirect to dashboard
  if (isAuthRoute && hasSession) {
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
    '/dashboard/:path*',
    '/workouts/:path*',
    '/meals/:path*',
    '/progress/:path*',
    '/history/:path*',
    '/exercises/:path*',
    '/foods/:path*',
    '/settings/:path*',
    '/login',
    '/register',
  ],
};
