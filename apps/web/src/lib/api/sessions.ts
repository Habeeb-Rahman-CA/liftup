import type {
  WorkoutSessionDto,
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
  PreviousExercisePerformanceDto,
  ExerciseHistoryItemDto,
  CalendarMonthResponseDto,
  UpsertCalendarEntryPayload,
} from '@liftup/types';
import { offlineDB } from '../offline-db';
import { requestJson } from './client';

export const sessionsApi = {
  async getActive(): Promise<WorkoutSessionDto | null> {
    try {
      const session = await requestJson<WorkoutSessionDto | null>(
        '/api/v1/sessions/active',
        'Failed to check active workout session',
      );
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

  start(payload: StartWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    return requestJson('/api/v1/sessions/start', 'Failed to start workout session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getById(id: string): Promise<WorkoutSessionDto> {
    return requestJson(`/api/v1/sessions/${id}`, 'Failed to load workout session');
  },

  skip(payload: SkipWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    return requestJson('/api/v1/sessions/skip', 'Failed to skip workout session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logRest(payload: LogRestDayPayload): Promise<WorkoutSessionDto> {
    return requestJson('/api/v1/sessions/rest', 'Failed to log rest day', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getHistory(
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
    return requestJson(
      `/api/v1/sessions/history${qs ? `?${qs}` : ''}`,
      'Failed to load workout history',
    );
  },

  getPreviousPerformance(exerciseId: string): Promise<PreviousExercisePerformanceDto> {
    return requestJson(
      `/api/v1/sessions/previous-performance/${exerciseId}`,
      'Failed to load previous exercise performance',
    );
  },

  getExerciseHistory(exerciseId: string): Promise<ExerciseHistoryItemDto[]> {
    return requestJson(
      `/api/v1/sessions/exercise-history/${exerciseId}`,
      'Failed to load exercise history records',
    );
  },

  update(id: string, payload: UpdateWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    return requestJson(`/api/v1/sessions/${id}`, 'Failed to update workout session', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  complete(id: string, payload: CompleteWorkoutSessionPayload): Promise<WorkoutSessionDto> {
    return requestJson(`/api/v1/sessions/${id}/complete`, 'Failed to complete workout session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  cancel(id: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/api/v1/sessions/${id}`, 'Failed to cancel workout session', {
      method: 'DELETE',
    });
  },

  addExercise(sessionId: string, payload: AddExerciseToSessionPayload): Promise<WorkoutSessionDto> {
    return requestJson(
      `/api/v1/sessions/${sessionId}/exercises`,
      'Failed to add exercise to session',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  removeExercise(sessionId: string, exerciseLogId: string): Promise<WorkoutSessionDto> {
    return requestJson(
      `/api/v1/sessions/${sessionId}/exercises/${exerciseLogId}`,
      'Failed to remove exercise from session',
      { method: 'DELETE' },
    );
  },

  createSet(exerciseLogId: string, payload: CreateSetLogPayload): Promise<SetLogDto> {
    return requestJson(
      `/api/v1/sessions/exercise-logs/${exerciseLogId}/sets`,
      'Failed to add set',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  updateSet(setId: string, payload: UpdateSetLogPayload): Promise<SetLogDto> {
    return requestJson(`/api/v1/sessions/sets/${setId}`, 'Failed to update set', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteSet(setId: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/api/v1/sessions/sets/${setId}`, 'Failed to remove set', {
      method: 'DELETE',
    });
  },

  getCalendarMonth(year: number, month: number): Promise<CalendarMonthResponseDto> {
    return requestJson(
      `/api/v1/sessions/calendar?year=${year}&month=${month}`,
      'Failed to load workout calendar',
      { cache: 'no-store' },
    );
  },

  upsertCalendarEntry(
    date: string,
    payload: UpsertCalendarEntryPayload,
  ): Promise<WorkoutSessionDto> {
    return requestJson(
      `/api/v1/sessions/calendar/${date}`,
      'Failed to save calendar workout entry',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
  },

  deleteCalendarEntry(date: string): Promise<{ success: boolean; message: string }> {
    return requestJson(
      `/api/v1/sessions/calendar/${date}`,
      'Failed to delete calendar workout entry',
      { method: 'DELETE' },
    );
  },
};
