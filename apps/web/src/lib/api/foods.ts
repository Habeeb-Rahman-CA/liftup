import type {
  FoodDto,
  FoodCategoryStatsDto,
  CreateFoodDto,
  UpdateFoodDto,
  FoodQueryParams,
} from '@liftup/types';
import { offlineDB } from '../offline-db';
import { requestJson } from './client';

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
      const list = await requestJson<FoodDto[]>(
        `/api/v1/foods${queryString}`,
        'Failed to fetch food library',
      );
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

  getCategories(): Promise<FoodCategoryStatsDto[]> {
    return requestJson('/api/v1/foods/categories', 'Failed to fetch food categories');
  },

  getById(id: string): Promise<FoodDto> {
    return requestJson(`/api/v1/foods/${id}`, 'Failed to fetch food details');
  },

  create(payload: CreateFoodDto): Promise<FoodDto> {
    return requestJson('/api/v1/foods', 'Failed to create food item', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateFoodDto): Promise<FoodDto> {
    return requestJson(`/api/v1/foods/${id}`, 'Failed to update food item', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  delete(id: string): Promise<{ message: string; id: string }> {
    return requestJson(`/api/v1/foods/${id}`, 'Failed to delete food item', {
      method: 'DELETE',
    });
  },
};
