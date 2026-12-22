import { getCookie, setCookie, deleteCookie } from 'cookies-next';
import type { AuthResponse, AuthTokens } from '@liftup/types';
import { offlineDB } from './offline-db';
import {
  OfflineError,
  TimeoutError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ServerError,
  ValidationError,
  normalizeNetworkError,
} from './network-errors';
import type {
  UserProfile,
  UpdateProfilePayload,
  ExerciseDto,
  CreateExercisePayload,
  UpdateExercisePayload,
  ReorderExercisesPayload,
  ExerciseQueryParams,
  WorkoutScheduleDto,
  CreateSchedulePayload,
  UpdateSchedulePayload,
  WorkoutDayDto,
  WorkoutDayExerciseDto,
  TodayWorkoutDto,
  AssignExercisePayload,
  BatchAssignExercisesPayload,
  UpdateAssignedExercisePayload,
  UpdateDayPayload,
  ReorderDayExercisesPayload,
  WorkoutSessionDto,
  ExerciseLogDto,
  SetLogDto,
  StartWorkoutSessionPayload,
  UpdateWorkoutSessionPayload,
  CompleteWorkoutSessionPayload,
  SkipWorkoutSessionPayload,
  LogRestDayPayload,
  WorkoutHistoryQueryParams,
  WorkoutHistoryResponseDto,
  AddExerciseToSessionPayload,
  CreateSetLogPayload,
  UpdateSetLogPayload,
  ExerciseProgressionDto,
  ProgressOverviewDto,
  PreviousExercisePerformanceDto,
  ExerciseHistoryItemDto,
  MealItemDto,
  MealDto,
  MealPlanDto,
  CreateMealItemDto,
  UpdateMealItemDto,
  CreateMealDto,
  UpdateMealDto,
  CreateMealPlanDto,
  UpdateMealPlanDto,
  MealItemLogDto,
  MealLogDto,
  MealDayLogDto,
  TodayMealsResponseDto,
  ToggleMealCompletionDto,
  ToggleMealItemCompletionDto,
  UpdateMealDayNoteDto,
  MealHistoryResponseDto,
  FoodDto,
  FoodCategoryStatsDto,
  CreateFoodDto,
  UpdateFoodDto,
  FoodQueryParams,
  PaginatedResult,
} from '@liftup/types';

export const TOKEN_COOKIE_KEY = 'liftup_access_token';
export const REFRESH_COOKIE_KEY = 'liftup_refresh_token';
const ACCESS_STORAGE_KEY = 'liftup_access_token';
const REFRESH_STORAGE_KEY = 'liftup_refresh_token';
const USER_STORAGE_KEY = 'liftup_cached_user';
const REFRESH_COOKIE_MAX_AGE = 90 * 24 * 60 * 60; // 90 days

export type RefreshResult =
  | { status: 'ok'; tokens: AuthTokens; user?: UserProfile }
  | { status: 'invalid' }
  | { status: 'transient_error' };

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
  try {
    deleteCookie(TOKEN_COOKIE_KEY, { path: '/' });
    deleteCookie(REFRESH_COOKIE_KEY, { path: '/' });
  } catch {
    // Ignore cookie delete errors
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
 * Decode JWT exp payload client-side to detect tokens that are expired or expiring soon.
 */
export function isTokenExpiringSoon(token: string, bufferSeconds = 300): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    const payload = JSON.parse(jsonPayload) as { exp?: number };
    if (!payload.exp) return false;
    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp - nowSeconds <= bufferSeconds;
  } catch {
    return true;
  }
}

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
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: existingRefreshToken }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Only treat explicit 401/403 as an invalid/expired refresh token
      if (res.status === 401 || res.status === 403) {
        return { status: 'invalid' };
      }

      if (!res.ok) {
        // 5xx / 429 / gateway errors during cold start should NOT log the user out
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

async function fetchWithAuth(
  url: string,
  init?: RequestInit & { timeoutMs?: number; _isRetry?: boolean },
): Promise<Response> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new OfflineError();
  }

  let activeToken = getStoredAccessToken();

  // Proactively refresh if access token is missing or expiring within 2 minutes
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
    const res = await fetch(url, {
      ...init,
      headers,
      signal: init?.signal || controller.signal,
    });

    clearTimeout(timeoutId);

    if (res.status === 401) {
      // Don't attempt infinite refresh loop if this was already a retry or refresh endpoint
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

export const exercisesApi = {
  async getAll(params?: ExerciseQueryParams): Promise<ExerciseDto[]> {
    const searchParams = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') {
      searchParams.set('category', params.category);
    }
    if (params?.search) {
      searchParams.set('search', params.search);
    }
    if (params?.isActive !== undefined && params.isActive !== 'all') {
      searchParams.set('isActive', String(params.isActive));
    }
    if (params?.sortBy) {
      searchParams.set('sortBy', params.sortBy);
    }
    if (params?.sortOrder) {
      searchParams.set('sortOrder', params.sortOrder);
    }

    const qs = searchParams.toString();
    const url = `/api/v1/exercises${qs ? `?${qs}` : ''}`;

    try {
      const res = await fetchWithAuth(url, { cache: 'no-store' });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(extractErrorMessage(err, 'Failed to fetch exercises'));
      }

      const data = await res.json();
      const list = data.data || data;
      if (Array.isArray(list) && list.length > 0) {
        offlineDB.cacheExercises(list).catch(() => {});
      }
      return list;
    } catch (err: any) {
      const cached = await offlineDB.getCachedExercises();
      if (cached && cached.length > 0) {
        let filtered = cached;
        if (params?.category && params.category !== 'ALL') {
          filtered = filtered.filter(e => e.category === params.category);
        }
        if (params?.search) {
          const s = params.search.toLowerCase();
          filtered = filtered.filter(e => e.name.toLowerCase().includes(s));
        }
        return filtered;
      }
      throw err;
    }
  },

  async getCategories(): Promise<{ category: string; count: number; activeCount: number }[]> {
    const res = await fetchWithAuth('/api/v1/exercises/categories', { cache: 'no-store' });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to fetch exercise categories'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async getById(id: string): Promise<ExerciseDto> {
    const res = await fetchWithAuth(`/api/v1/exercises/${id}`);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to fetch exercise'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async create(payload: CreateExercisePayload): Promise<ExerciseDto> {
    const res = await fetchWithAuth('/api/v1/exercises', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to create exercise'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async update(id: string, payload: UpdateExercisePayload): Promise<ExerciseDto> {
    const res = await fetchWithAuth(`/api/v1/exercises/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to update exercise'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async toggleActive(id: string): Promise<ExerciseDto> {
    const res = await fetchWithAuth(`/api/v1/exercises/${id}/toggle-active`, {
      method: 'PATCH',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to toggle exercise status'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async reorder(
    payload: ReorderExercisesPayload,
  ): Promise<{ success: boolean; updatedCount: number }> {
    const res = await fetchWithAuth('/api/v1/exercises/reorder', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to reorder exercises'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async delete(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/exercises/${id}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to delete exercise'));
    }

    const data = await res.json();
    return data.data || data;
  },
};

export const schedulesApi = {
  async list(): Promise<WorkoutScheduleDto[]> {
    const res = await fetchWithAuth('/api/v1/schedules', { cache: 'no-store' });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to fetch workout schedule groups'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async create(payload: CreateSchedulePayload): Promise<WorkoutScheduleDto> {
    const res = await fetchWithAuth('/api/v1/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to create workout schedule group'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async update(scheduleId: string, payload: UpdateSchedulePayload): Promise<WorkoutScheduleDto> {
    const res = await fetchWithAuth(`/api/v1/schedules/${scheduleId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to update workout schedule group'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async activate(scheduleId: string): Promise<WorkoutScheduleDto> {
    const res = await fetchWithAuth(`/api/v1/schedules/${scheduleId}/activate`, {
      method: 'PATCH',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to activate workout schedule group'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async delete(
    scheduleId: string,
  ): Promise<{ success: boolean; message: string; activeScheduleId: string }> {
    const res = await fetchWithAuth(`/api/v1/schedules/${scheduleId}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to delete workout schedule group'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async getActiveSchedule(): Promise<WorkoutScheduleDto> {
    const res = await fetchWithAuth('/api/v1/schedules/active', { cache: 'no-store' });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to fetch weekly schedule'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async getTodayWorkout(): Promise<TodayWorkoutDto> {
    const res = await fetchWithAuth('/api/v1/schedules/today', { cache: 'no-store' });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, "Failed to fetch today's workout"));
    }

    const data = await res.json();
    return data.data || data;
  },

  async updateDay(dayId: string, payload: UpdateDayPayload): Promise<WorkoutDayDto> {
    const res = await fetchWithAuth(`/api/v1/schedules/days/${dayId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to update workout day'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async assignExercise(
    dayId: string,
    payload: AssignExercisePayload,
  ): Promise<WorkoutDayExerciseDto> {
    const res = await fetchWithAuth(`/api/v1/schedules/days/${dayId}/exercises`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to assign exercise to workout day'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async batchAssignExercises(
    dayId: string,
    payload: BatchAssignExercisesPayload,
  ): Promise<WorkoutDayExerciseDto[]> {
    const res = await fetchWithAuth(`/api/v1/schedules/days/${dayId}/batch-exercises`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to assign exercises to workout day'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async updateAssignedExercise(
    assignedId: string,
    payload: UpdateAssignedExercisePayload,
  ): Promise<WorkoutDayExerciseDto> {
    const res = await fetchWithAuth(`/api/v1/schedules/assigned-exercises/${assignedId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to update assigned exercise'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async removeAssignedExercise(assignedId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/schedules/assigned-exercises/${assignedId}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to remove assigned exercise'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async reorderDayExercises(
    dayId: string,
    payload: ReorderDayExercisesPayload,
  ): Promise<{ success: boolean; updatedCount: number }> {
    const res = await fetchWithAuth(`/api/v1/schedules/days/${dayId}/reorder`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to reorder exercises'));
    }

    const data = await res.json();
    return data.data || data;
  },

  async resetToDefault(): Promise<WorkoutScheduleDto> {
    const res = await fetchWithAuth('/api/v1/schedules/reset-default', {
      method: 'POST',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessage(err, 'Failed to reset schedule to default'));
    }

    const data = await res.json();
    return data.data || data;
  },
};

export const sessionsApi = {
  async getActive(): Promise<WorkoutSessionDto | null> {
    try {
      const res = await fetchWithAuth('/api/v1/sessions/active');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to check active workout session');
      }
      const data = await res.json();
      const session = data.data || data;
      if (session) {
        offlineDB.saveActiveSession(session).catch(() => {});
      } else {
        offlineDB.clearActiveSession().catch(() => {});
      }
      return session;
    } catch (err: any) {
      const cached = await offlineDB.getActiveSession();
      if (cached) return cached;
      throw err;
    }
  },

  async start(payload: StartWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth('/api/v1/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to start workout session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getById(id: string): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/${id}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load workout session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async skip(payload: SkipWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth('/api/v1/sessions/skip', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to skip workout session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async logRest(payload: LogRestDayPayload): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth('/api/v1/sessions/rest', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to log rest day');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getHistory(
    paramsOrPage: WorkoutHistoryQueryParams | number = 1,
    limitArg: number = 20,
  ): Promise<WorkoutHistoryResponseDto> {
    const params: WorkoutHistoryQueryParams =
      typeof paramsOrPage === 'number' ? { page: paramsOrPage, limit: limitArg } : paramsOrPage;

    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
    if (params.search) searchParams.set('search', params.search);

    const qs = searchParams.toString();
    const res = await fetchWithAuth(`/api/v1/sessions/history${qs ? `?${qs}` : ''}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load workout history');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getPreviousPerformance(exerciseId: string): Promise<PreviousExercisePerformanceDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/previous-performance/${exerciseId}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load previous exercise performance');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getExerciseHistory(exerciseId: string): Promise<ExerciseHistoryItemDto[]> {
    const res = await fetchWithAuth(`/api/v1/sessions/exercise-history/${exerciseId}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load exercise history records');
    }
    const data = await res.json();
    return data.data || data;
  },

  async update(id: string, payload: UpdateWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update workout session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async complete(id: string, payload: CompleteWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to complete workout session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async cancel(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/sessions/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to cancel workout session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async addExercise(
    sessionId: string,
    payload: AddExerciseToSessionPayload,
  ): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/${sessionId}/exercises`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to add exercise to session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async removeExercise(sessionId: string, exerciseLogId: string): Promise<WorkoutSessionDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/${sessionId}/exercises/${exerciseLogId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to remove exercise from session');
    }
    const data = await res.json();
    return data.data || data;
  },

  async createSet(exerciseLogId: string, payload: CreateSetLogPayload): Promise<SetLogDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/exercise-logs/${exerciseLogId}/sets`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to add set');
    }
    const data = await res.json();
    return data.data || data;
  },

  async updateSet(setId: string, payload: UpdateSetLogPayload): Promise<SetLogDto> {
    const res = await fetchWithAuth(`/api/v1/sessions/sets/${setId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update set');
    }
    const data = await res.json();
    return data.data || data;
  },

  async deleteSet(setId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/sessions/sets/${setId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to remove set');
    }
    const data = await res.json();
    return data.data || data;
  },
};

export const progressionApi = {
  async getOverview(): Promise<ProgressOverviewDto> {
    const res = await fetchWithAuth('/api/v1/progression/overview', { cache: 'no-store' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load progress overview');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getExerciseProgression(exerciseId: string): Promise<ExerciseProgressionDto> {
    const res = await fetchWithAuth(`/api/v1/progression/exercise/${exerciseId}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load exercise progression');
    }
    const data = await res.json();
    return data.data || data;
  },
};

export const mealsApi = {
  async getToday(date?: string): Promise<TodayMealsResponseDto> {
    const targetDate = date || new Date().toLocaleDateString('en-CA');
    const url = `/api/v1/meals/today?date=${targetDate}`;
    const res = await fetchWithAuth(url, { cache: 'no-store' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Failed to load today's meals");
    }
    const data = await res.json();
    return data.data || data;
  },

  async toggleMeal(
    mealLogId: string,
    payload?: ToggleMealCompletionDto,
  ): Promise<TodayMealsResponseDto> {
    const res = await fetchWithAuth(`/api/v1/meals/today/meal/${mealLogId}/toggle`, {
      method: 'PATCH',
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to toggle meal completion');
    }
    const data = await res.json();
    return data.data || data;
  },

  async toggleItem(
    itemLogId: string,
    payload?: ToggleMealItemCompletionDto,
  ): Promise<TodayMealsResponseDto> {
    const res = await fetchWithAuth(`/api/v1/meals/today/item/${itemLogId}/toggle`, {
      method: 'PATCH',
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to toggle food item completion');
    }
    const data = await res.json();
    return data.data || data;
  },

  async updateDayNote(date: string, note: string): Promise<TodayMealsResponseDto> {
    const res = await fetchWithAuth(`/api/v1/meals/today/note?date=${date}`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update nutrition note');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getHistory(limit = 30): Promise<MealHistoryResponseDto> {
    const res = await fetchWithAuth(`/api/v1/meals/history?limit=${limit}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load meal history');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getPlans(): Promise<MealPlanDto[]> {
    const res = await fetchWithAuth('/api/v1/meals/plans', { cache: 'no-store' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load meal plans');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getActivePlan(): Promise<MealPlanDto> {
    const res = await fetchWithAuth('/api/v1/meals/plans/active', { cache: 'no-store' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to load active meal plan');
    }
    const data = await res.json();
    return data.data || data;
  },

  async createPlan(payload: CreateMealPlanDto): Promise<MealPlanDto> {
    const res = await fetchWithAuth('/api/v1/meals/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to create meal plan');
    }
    const data = await res.json();
    return data.data || data;
  },

  async updatePlan(planId: string, payload: UpdateMealPlanDto): Promise<MealPlanDto> {
    const res = await fetchWithAuth(`/api/v1/meals/plans/${planId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update meal plan');
    }
    const data = await res.json();
    return data.data || data;
  },

  async activatePlan(planId: string): Promise<MealPlanDto> {
    const res = await fetchWithAuth(`/api/v1/meals/plans/${planId}/activate`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to activate meal plan');
    }
    const data = await res.json();
    return data.data || data;
  },

  async deletePlan(planId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/meals/plans/${planId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to delete meal plan');
    }
    const data = await res.json();
    return data.data || data;
  },

  async addMeal(planId: string, payload: CreateMealDto): Promise<MealDto> {
    const res = await fetchWithAuth(`/api/v1/meals/plans/${planId}/meals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to add meal');
    }
    const data = await res.json();
    return data.data || data;
  },

  async updateMeal(mealId: string, payload: UpdateMealDto): Promise<MealDto> {
    const res = await fetchWithAuth(`/api/v1/meals/meals/${mealId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update meal');
    }
    const data = await res.json();
    return data.data || data;
  },

  async deleteMeal(mealId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/meals/meals/${mealId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to delete meal');
    }
    const data = await res.json();
    return data.data || data;
  },

  async addItem(mealId: string, payload: CreateMealItemDto): Promise<MealItemDto> {
    const res = await fetchWithAuth(`/api/v1/meals/meals/${mealId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to add food item');
    }
    const data = await res.json();
    return data.data || data;
  },

  async addBatchItems(mealId: string, items: CreateMealItemDto[]): Promise<MealItemDto[]> {
    const res = await fetchWithAuth(`/api/v1/meals/${mealId}/items/batch`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to add food items');
    }
    const data = await res.json();
    return data.data || data;
  },

  async updateItem(itemId: string, payload: UpdateMealItemDto): Promise<MealItemDto> {
    const res = await fetchWithAuth(`/api/v1/meals/items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update food item');
    }
    const data = await res.json();
    return data.data || data;
  },

  async deleteItem(itemId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithAuth(`/api/v1/meals/items/${itemId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to remove food item');
    }
    const data = await res.json();
    return data.data || data;
  },
};

export const foodsApi = {
  async getAll(params?: FoodQueryParams): Promise<FoodDto[]> {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.search) query.set('search', params.search);
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.sortBy) query.set('sortBy', params.sortBy);
    if (params?.sortOrder) query.set('sortOrder', params.sortOrder);

    const queryString = query.toString() ? `?${query.toString()}` : '';

    try {
      const res = await fetchWithAuth(`/api/v1/foods${queryString}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to fetch food library');
      }
      const data = await res.json();
      const list = data.data || data;
      if (Array.isArray(list) && list.length > 0) {
        offlineDB.cacheFoods(list).catch(() => {});
      }
      return list;
    } catch (err: any) {
      const cached = await offlineDB.getCachedFoods();
      if (cached && cached.length > 0) {
        let filtered = cached;
        if (params?.category && params.category !== 'ALL') {
          filtered = filtered.filter(f => f.category === params.category);
        }
        if (params?.search) {
          const s = params.search.toLowerCase();
          filtered = filtered.filter(f => f.name.toLowerCase().includes(s));
        }
        return filtered;
      }
      throw err;
    }
  },

  async getCategories(): Promise<FoodCategoryStatsDto[]> {
    const res = await fetchWithAuth('/api/v1/foods/categories');
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch food categories');
    }
    const data = await res.json();
    return data.data || data;
  },

  async getById(id: string): Promise<FoodDto> {
    const res = await fetchWithAuth(`/api/v1/foods/${id}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch food details');
    }
    const data = await res.json();
    return data.data || data;
  },

  async create(payload: CreateFoodDto): Promise<FoodDto> {
    const res = await fetchWithAuth('/api/v1/foods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to create food item');
    }
    const data = await res.json();
    return data.data || data;
  },

  async update(id: string, payload: UpdateFoodDto): Promise<FoodDto> {
    const res = await fetchWithAuth(`/api/v1/foods/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update food item');
    }
    const data = await res.json();
    return data.data || data;
  },

  async delete(id: string): Promise<{ message: string; id: string }> {
    const res = await fetchWithAuth(`/api/v1/foods/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to delete food item');
    }
    const data = await res.json();
    return data.data || data;
  },
};

export const usersApi = {
  async getProfile(): Promise<UserProfile> {
    const res = await fetchWithAuth('/api/v1/users/profile');
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch user profile');
    }
    const data = await res.json();
    return data.data || data;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
    const res = await fetchWithAuth('/api/v1/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update profile');
    }
    const data = await res.json();
    return data.data || data;
  },
};
