import { getCookie, setCookie, deleteCookie } from 'cookies-next';
import type { AuthTokens, UserProfile } from '@liftup/types';

export const TOKEN_COOKIE_KEY = 'liftup_access_token';
export const REFRESH_COOKIE_KEY = 'liftup_refresh_token';

const ACCESS_STORAGE_KEY = 'liftup_access_token';
const REFRESH_STORAGE_KEY = 'liftup_refresh_token';
const USER_STORAGE_KEY = 'liftup_cached_user';
const REFRESH_COOKIE_MAX_AGE = 90 * 24 * 60 * 60; // 90 days

export function saveAuthTokens(tokens: AuthTokens) {
  const isProd = process.env.NODE_ENV === 'production';
  const accessMaxAge = tokens.expiresIn || 24 * 60 * 60;

  setCookie(TOKEN_COOKIE_KEY, tokens.accessToken, {
    maxAge: accessMaxAge,
    path: '/',
    sameSite: 'lax',
    secure: isProd,
  });
  setCookie(REFRESH_COOKIE_KEY, tokens.refreshToken, {
    maxAge: REFRESH_COOKIE_MAX_AGE,
    path: '/',
    sameSite: 'lax',
    secure: isProd,
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACCESS_STORAGE_KEY, tokens.accessToken);
      window.localStorage.setItem(REFRESH_STORAGE_KEY, tokens.refreshToken);
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function setCachedUser(profile: UserProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (profile) {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    } else {
      window.localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getCachedUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function getStoredAccessToken(): string | undefined {
  const cookieToken = getCookie(TOKEN_COOKIE_KEY) as string | undefined;
  if (cookieToken) return cookieToken;

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(ACCESS_STORAGE_KEY) || undefined;
      if (stored && !isTokenExpiringSoon(stored, 0)) {
        const isProd = process.env.NODE_ENV === 'production';
        setCookie(TOKEN_COOKIE_KEY, stored, {
          maxAge: 24 * 60 * 60,
          path: '/',
          sameSite: 'lax',
          secure: isProd,
        });
        return stored;
      }
    } catch {
      // Ignore storage errors
    }
  }

  return undefined;
}

export function getStoredRefreshToken(): string | undefined {
  const cookieToken = getCookie(REFRESH_COOKIE_KEY) as string | undefined;
  if (cookieToken) return cookieToken;

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(REFRESH_STORAGE_KEY) || undefined;
      if (stored) {
        // Re-sync cookie if iOS/Safari ITP evicted the JS cookie
        const isProd = process.env.NODE_ENV === 'production';
        setCookie(REFRESH_COOKIE_KEY, stored, {
          maxAge: REFRESH_COOKIE_MAX_AGE,
          path: '/',
          sameSite: 'lax',
          secure: isProd,
        });
        return stored;
      }
    } catch {
      // Ignore storage errors
    }
  }

  return undefined;
}

export function clearAuthStorage() {
  const isProd = process.env.NODE_ENV === 'production';
  try {
    deleteCookie(TOKEN_COOKIE_KEY, { path: '/', sameSite: 'lax', secure: isProd });
    deleteCookie(REFRESH_COOKIE_KEY, { path: '/', sameSite: 'lax', secure: isProd });
    deleteCookie(TOKEN_COOKIE_KEY, { path: '/' });
    deleteCookie(REFRESH_COOKIE_KEY, { path: '/' });
  } catch {
    // Ignore cookie delete errors
  }

  if (typeof document !== 'undefined') {
    try {
      const secureFlag = isProd ? '; Secure' : '';
      document.cookie = `${TOKEN_COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
      document.cookie = `${REFRESH_COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
      document.cookie = `${TOKEN_COOKIE_KEY}=; Path=/; Max-Age=0`;
      document.cookie = `${REFRESH_COOKIE_KEY}=; Path=/; Max-Age=0`;
    } catch {
      // Ignore document.cookie errors
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(ACCESS_STORAGE_KEY);
      window.localStorage.removeItem(REFRESH_STORAGE_KEY);
      window.localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Safely decode a JWT payload (handles base64url without '=' padding).
 */
export function decodeJwtPayload<T = Record<string, unknown>>(token: string): T | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64Url.length % 4)) % 4;
    const padded = base64Url + '='.repeat(padLength);
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    return JSON.parse(jsonPayload) as T;
  } catch {
    return null;
  }
}

/**
 * Decode JWT exp payload client-side to detect tokens that are expired or expiring soon.
 */
export function isTokenExpiringSoon(token: string, bufferSeconds = 300): boolean {
  const payload = decodeJwtPayload<{ exp?: number }>(token);
  if (!payload) return true;
  if (!payload.exp) return false;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp - nowSeconds <= bufferSeconds;
}
