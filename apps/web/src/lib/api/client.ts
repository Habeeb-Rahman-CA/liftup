import type { AuthResponse, AuthTokens, UserProfile } from '@liftup/types';
import {
  OfflineError,
  TimeoutError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ServerError,
  normalizeNetworkError,
} from '../network-errors';
import {
  saveAuthTokens,
  setCachedUser,
  getStoredAccessToken,
  getStoredRefreshToken,
  clearAuthStorage,
  isTokenExpiringSoon,
} from './auth-storage';
import { apiUrl } from '../runtime';

export type RefreshResult =
  | { status: 'ok'; tokens: AuthTokens; user?: UserProfile }
  | { status: 'invalid' }
  | { status: 'transient_error' };

export function extractErrorMessage(errJson: any, fallback: string): string {
  if (!errJson) return fallback;
  if (typeof errJson.error?.message === 'string' && errJson.error.message.trim()) {
    return errJson.error.message.trim();
  }
  if (typeof errJson.message === 'string' && errJson.message.trim()) {
    return errJson.message.trim();
  }
  if (typeof errJson.error === 'string' && errJson.error.trim()) {
    return errJson.error.trim();
  }
  return fallback;
}

let refreshTokenPromise: Promise<RefreshResult> | null = null;

export async function refreshAuthTokens(): Promise<RefreshResult> {
  if (refreshTokenPromise) {
    return refreshTokenPromise;
  }

  const existingRefreshToken = getStoredRefreshToken();
  if (!existingRefreshToken) {
    return { status: 'invalid' };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { status: 'transient_error' };
  }

  refreshTokenPromise = (async (): Promise<RefreshResult> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch(apiUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: existingRefreshToken }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (res.status === 401 || res.status === 403) {
        return { status: 'invalid' };
      }

      if (!res.ok) {
        return { status: 'transient_error' };
      }

      const data = await res.json().catch(() => null);
      const authData: AuthResponse | undefined = data?.data || data;

      if (!authData?.tokens?.accessToken) {
        return { status: 'transient_error' };
      }

      saveAuthTokens(authData.tokens);
      if (authData.user) {
        setCachedUser(authData.user);
      }

      return {
        status: 'ok',
        tokens: authData.tokens,
        user: authData.user,
      };
    } catch {
      clearTimeout(timeoutId);
      return { status: 'transient_error' };
    } finally {
      refreshTokenPromise = null;
    }
  })();

  return refreshTokenPromise;
}

export function handleSessionExpired() {
  clearAuthStorage();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('liftup:session-expired'));
    const currentPath = window.location.pathname;
    if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
      window.location.href = '/login?reason=session_expired';
    }
  }
}

function getAuthHeaders(overrideToken?: string): HeadersInit {
  const token = overrideToken || getStoredAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchWithAuth(
  url: string,
  init?: RequestInit & { timeoutMs?: number; _isRetry?: boolean },
): Promise<Response> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new OfflineError();
  }

  let activeToken = getStoredAccessToken();

  if (
    !init?._isRetry &&
    !url.includes('/auth/refresh') &&
    (!activeToken || isTokenExpiringSoon(activeToken, 120)) &&
    getStoredRefreshToken()
  ) {
    const refreshResult = await refreshAuthTokens();
    if (refreshResult.status === 'ok') {
      activeToken = refreshResult.tokens.accessToken;
    } else if (refreshResult.status === 'invalid') {
      handleSessionExpired();
      throw new UnauthorizedError();
    }
  }

  const headers = {
    ...getAuthHeaders(activeToken),
    ...(init?.headers || {}),
  };

  const timeoutMs = init?.timeoutMs || 25000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(apiUrl(url), {
      ...init,
      headers,
      signal: init?.signal || controller.signal,
    });

    clearTimeout(timeoutId);

    if (res.status === 401) {
      if (!init?._isRetry && !url.includes('/auth/refresh')) {
        const refreshResult = await refreshAuthTokens();
        if (refreshResult.status === 'ok') {
          const retryHeaders = {
            ...(init?.headers || {}),
            Authorization: `Bearer ${refreshResult.tokens.accessToken}`,
          };
          return fetchWithAuth(url, {
            ...init,
            headers: retryHeaders,
            _isRetry: true,
          });
        }
        if (refreshResult.status === 'transient_error') {
          throw new ServerError(
            503,
            'Connection issue while refreshing session. Please try again.',
          );
        }
      }

      handleSessionExpired();
      throw new UnauthorizedError();
    }

    if (res.status === 403) {
      const err = await res.json().catch(() => ({}));
      throw new ForbiddenError(extractErrorMessage(err, 'Access denied'));
    }

    if (res.status === 404) {
      const err = await res.json().catch(() => ({}));
      throw new NotFoundError(extractErrorMessage(err, 'Resource not found'));
    }

    if (res.status === 408) {
      throw new TimeoutError('Request timed out');
    }

    if (res.status === 429) {
      const err = await res.json().catch(() => ({}));
      throw new RateLimitError(extractErrorMessage(err, 'Too many requests'));
    }

    if (res.status >= 500) {
      const err = await res.json().catch(() => ({}));
      throw new ServerError(
        res.status,
        extractErrorMessage(err, 'Database or server temporarily unavailable'),
      );
    }

    return res;
  } catch (err: any) {
    clearTimeout(timeoutId);
    throw normalizeNetworkError(err);
  }
}

/**
 * Shared JSON request helper with unified error extraction and response unwrapping.
 */
export async function requestJson<T>(
  url: string,
  fallbackError: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  const res = await fetchWithAuth(url, init);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(extractErrorMessage(err, fallbackError));
  }
  const data = await res.json();
  return (data.data !== undefined ? data.data : data) as T;
}
