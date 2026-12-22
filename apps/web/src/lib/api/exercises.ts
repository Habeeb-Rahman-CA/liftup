import type {
  ExerciseDto,
  CreateExercisePayload,
  UpdateExercisePayload,
  ReorderExercisesPayload,
  ExerciseQueryParams,
} from '@liftup/types';
import { offlineDB } from '../offline-db';
import { requestJson } from './client';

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
      const list = await requestJson<ExerciseDto[]>(url, 'Failed to fetch exercises', {
        cache: 'no-store',
      });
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

  getCategories(): Promise<{ category: string; count: number; activeCount: number }[]> {
    return requestJson('/api/v1/exercises/categories', 'Failed to fetch exercise categories', {
      cache: 'no-store',
    });
  },

  getById(id: string): Promise<ExerciseDto> {
    return requestJson(`/api/v1/exercises/${id}`, 'Failed to fetch exercise');
  },

  create(payload: CreateExercisePayload): Promise<ExerciseDto> {
    return requestJson('/api/v1/exercises', 'Failed to create exercise', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateExercisePayload): Promise<ExerciseDto> {
    return requestJson(`/api/v1/exercises/${id}`, 'Failed to update exercise', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  toggleActive(id: string): Promise<ExerciseDto> {
    return requestJson(
      `/api/v1/exercises/${id}/toggle-active`,
      'Failed to toggle exercise status',
      {
        method: 'PATCH',
      },
    );
  },

  reorder(payload: ReorderExercisesPayload): Promise<{ success: boolean; updatedCount: number }> {
    return requestJson('/api/v1/exercises/reorder', 'Failed to reorder exercises', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/api/v1/exercises/${id}`, 'Failed to delete exercise', {
      method: 'DELETE',
    });
  },
};
