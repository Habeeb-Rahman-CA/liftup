'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { UserProfile, AuthResponse, LoginPayload, RegisterPayload } from '@liftup/types';

import {
  refreshAuthTokens,
  saveAuthTokens,
  clearAuthStorage,
  getStoredAccessToken,
  getStoredRefreshToken,
  getCachedUser,
  setCachedUser,
  isTokenExpiringSoon,
  decodeJwtPayload,
} from '@/lib/api-client';
import { apiUrl } from '@/lib/runtime';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  login: (_payload: LoginPayload) => Promise<void>;
  register: (_payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type FetchMeResult =
  | { status: 'ok'; profile: UserProfile }
  | { status: 'unauthorized' }
  | { status: 'transient_error' };

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchCurrentUser = useCallback(async (authToken: string): Promise<FetchMeResult> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch(apiUrl('/api/v1/auth/me'), {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (res.status === 401 || res.status === 403) {
        return { status: 'unauthorized' };
      }

      if (!res.ok) {
        return { status: 'transient_error' };
      }

      const data = await res.json();
      const profile = (data.data || data) as UserProfile;
      setCachedUser(profile);
      return { status: 'ok', profile };
    } catch {
      clearTimeout(timeoutId);
      return { status: 'transient_error' };
    }
  }, []);

  // Listen for global session-expired events from any API call
  useEffect(() => {
    const handleExpiredEvent = () => {
      setToken(null);
      setUser(null);
    };

    window.addEventListener('liftup:session-expired', handleExpiredEvent);
    return () => {
      window.removeEventListener('liftup:session-expired', handleExpiredEvent);
    };
  }, []);

  // Initial auth bootstrap (instant hydration from cache + background verification)
  useEffect(() => {
    const decodeFallbackUser = (jwt: string): UserProfile | null => {
      const payload = decodeJwtPayload<{
        sub?: string;
        email?: string;
        role?: 'USER' | 'ADMIN';
      }>(jwt);
      if (!payload?.sub || !payload?.email) return null;
      const now = new Date().toISOString();
      return {
        id: payload.sub,
        email: payload.email,
        name: null,
        avatar: null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        role: payload.role || 'USER',
        createdAt: now,
        updatedAt: now,
      };
    };

    const initAuth = async () => {
      const storedToken = getStoredAccessToken();
      const storedRefresh = getStoredRefreshToken();
      const cachedUser = getCachedUser() || (storedToken ? decodeFallbackUser(storedToken) : null);

      // Instant boot: if we have a cached/decoded user and tokens, unblock the UI immediately
      // and verify/refresh in the background instead of blocking on a 30s Render cold start.
      if (cachedUser && (storedToken || storedRefresh)) {
        setToken(storedToken || null);
        setUser(cachedUser);
        setLoading(false);
      }

      // Offline boot: nothing to verify over network
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setLoading(false);
        return;
      }

      // If we have a non-expired access token, verify it in background
      if (storedToken && !isTokenExpiringSoon(storedToken, 60)) {
        setToken(storedToken);
        const meResult = await fetchCurrentUser(storedToken);
        if (meResult.status === 'ok') {
          setUser(meResult.profile);
          setLoading(false);
          return;
        }
        if (meResult.status === 'transient_error') {
          setLoading(false);
          return;
        }
      }

      // Otherwise silently refresh using the 90-day refresh token
      if (storedRefresh) {
        const refreshResult = await refreshAuthTokens();
        if (refreshResult.status === 'ok') {
          setToken(refreshResult.tokens.accessToken);
          if (refreshResult.user) {
            setUser(refreshResult.user);
            setLoading(false);
            return;
          }
          const meResult = await fetchCurrentUser(refreshResult.tokens.accessToken);
          if (meResult.status === 'ok') {
            setUser(meResult.profile);
          }
          setLoading(false);
          return;
        }

        if (refreshResult.status === 'transient_error') {
          // Do not log out on transient error / cold start
          setLoading(false);
          return;
        }

        if (refreshResult.status === 'invalid') {
          clearAuthStorage();
          setToken(null);
          setUser(null);
          setLoading(false);
          return;
        }
      } else if (storedToken) {
        // Access token existed (likely expired/invalid) and there is no refresh token: clear stale session
        clearAuthStorage();
        setToken(null);
        setUser(null);
      }

      setLoading(false);
    };

    void initAuth();
  }, [fetchCurrentUser]);

  // Proactive silent refresh when PWA returns to foreground, reconnects, or periodically
  useEffect(() => {
    const ensureFreshSession = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      const currentRefresh = getStoredRefreshToken();
      if (!currentRefresh) return;

      const currentAccess = getStoredAccessToken();
      // Refresh proactively if access token is missing or expiring within 15 minutes
      if (!currentAccess || isTokenExpiringSoon(currentAccess, 15 * 60)) {
        const result = await refreshAuthTokens();
        if (result.status === 'ok') {
          setToken(result.tokens.accessToken);
          if (result.user) {
            setUser(result.user);
          }
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void ensureFreshSession();
      }
    };

    const handleOnline = () => {
      void ensureFreshSession();
    };

    const intervalId = window.setInterval(ensureFreshSession, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const saveAuthSession = (authData: AuthResponse) => {
    const { user: profile, tokens } = authData;
    saveAuthTokens(tokens);
    setCachedUser(profile);
    setToken(tokens.accessToken);
    setUser(profile);
    setLoading(false);
  };

  const postAuthWithRetry = async (
    url: string,
    payload: unknown,
    fallbackError: string,
  ): Promise<AuthResponse> => {
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(apiUrl(url), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => null);

        // Render free-tier cold start or Vercel proxy timeout (502/503/504)
        if (
          (res.status === 502 || res.status === 503 || res.status === 504) &&
          attempt < maxAttempts
        ) {
          await new Promise(resolve => setTimeout(resolve, 2500));
          continue;
        }

        if (!res.ok) {
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            throw new Error('Server is waking up. Please wait a few seconds and try again.');
          }
          const errorMsg = data?.error?.message || data?.message || fallbackError;
          throw new Error(errorMsg);
        }

        const authResponse: AuthResponse | undefined = data?.data || data;
        if (!authResponse?.tokens?.accessToken || !authResponse?.user) {
          if (attempt < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
          throw new Error('Server is starting up. Please try again in a moment.');
        }

        return authResponse;
      } catch (err) {
        if (err instanceof TypeError && attempt < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 2500));
          continue;
        }
        if (err instanceof SyntaxError) {
          throw new Error('Server is waking up. Please wait a few seconds and try again.');
        }
        throw err;
      }
    }

    throw new Error('Server is waking up. Please wait a few seconds and try again.');
  };

  const login = async (payload: LoginPayload) => {
    const authResponse = await postAuthWithRetry(
      '/api/v1/auth/login',
      payload,
      'Login failed. Please check your credentials.',
    );
    saveAuthSession(authResponse);
  };

  const register = async (payload: RegisterPayload) => {
    const authResponse = await postAuthWithRetry(
      '/api/v1/auth/register',
      payload,
      'Registration failed. Please try again.',
    );
    saveAuthSession(authResponse);
  };

  const logout = async () => {
    const currentToken = token || getStoredAccessToken();
    const refreshToken = getStoredRefreshToken();

    if (currentToken) {
      try {
        await fetch(apiUrl('/api/v1/auth/logout'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentToken}`,
          },
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        // Ignore network failure on logout
      }
    }

    clearAuthStorage();
    setToken(null);
    setUser(null);
  };

  const refreshProfile = async () => {
    const currentToken = token || getStoredAccessToken();
    if (currentToken) {
      const meResult = await fetchCurrentUser(currentToken);
      if (meResult.status === 'ok') {
        setUser(meResult.profile);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
