import type {
  MealItemDto,
  MealDto,
  MealPlanDto,
  CreateMealItemDto,
  UpdateMealItemDto,
  CreateMealDto,
  UpdateMealDto,
  CreateMealPlanDto,
  UpdateMealPlanDto,
  TodayMealsResponseDto,
  ToggleMealCompletionDto,
  ToggleMealItemCompletionDto,
  MealHistoryResponseDto,
} from '@liftup/types';
import { requestJson } from './client';

export const mealsApi = {
  getToday(date?: string): Promise<TodayMealsResponseDto> {
    const targetDate = date || new Date().toLocaleDateString('en-CA');
    return requestJson(`/api/v1/meals/today?date=${targetDate}`, "Failed to load today's meals", {
      cache: 'no-store',
    });
  },

  toggleMeal(mealLogId: string, payload?: ToggleMealCompletionDto): Promise<TodayMealsResponseDto> {
    return requestJson(
      `/api/v1/meals/today/meal/${mealLogId}/toggle`,
      'Failed to toggle meal completion',
      {
        method: 'PATCH',
        body: payload ? JSON.stringify(payload) : undefined,
      },
    );
  },

  toggleItem(
    itemLogId: string,
    payload?: ToggleMealItemCompletionDto,
  ): Promise<TodayMealsResponseDto> {
    return requestJson(
      `/api/v1/meals/today/item/${itemLogId}/toggle`,
      'Failed to toggle food item completion',
      {
        method: 'PATCH',
        body: payload ? JSON.stringify(payload) : undefined,
      },
    );
  },

  updateDayNote(date: string, note: string): Promise<TodayMealsResponseDto> {
    return requestJson(`/api/v1/meals/today/note?date=${date}`, 'Failed to update nutrition note', {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    });
  },

  getHistory(limit = 30): Promise<MealHistoryResponseDto> {
    return requestJson(`/api/v1/meals/history?limit=${limit}`, 'Failed to load meal history', {
      cache: 'no-store',
    });
  },

  getPlans(): Promise<MealPlanDto[]> {
    return requestJson('/api/v1/meals/plans', 'Failed to load meal plans', {
      cache: 'no-store',
    });
  },

  getActivePlan(): Promise<MealPlanDto> {
    return requestJson('/api/v1/meals/plans/active', 'Failed to load active meal plan', {
      cache: 'no-store',
    });
  },

  createPlan(payload: CreateMealPlanDto): Promise<MealPlanDto> {
    return requestJson('/api/v1/meals/plans', 'Failed to create meal plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updatePlan(planId: string, payload: UpdateMealPlanDto): Promise<MealPlanDto> {
    return requestJson(`/api/v1/meals/plans/${planId}`, 'Failed to update meal plan', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  activatePlan(planId: string): Promise<MealPlanDto> {
    return requestJson(`/api/v1/meals/plans/${planId}/activate`, 'Failed to activate meal plan', {
      method: 'POST',
    });
  },

  deletePlan(planId: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/api/v1/meals/plans/${planId}`, 'Failed to delete meal plan', {
      method: 'DELETE',
    });
  },

  addMeal(planId: string, payload: CreateMealDto): Promise<MealDto> {
    return requestJson(`/api/v1/meals/plans/${planId}/meals`, 'Failed to add meal', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMeal(mealId: string, payload: UpdateMealDto): Promise<MealDto> {
    return requestJson(`/api/v1/meals/meals/${mealId}`, 'Failed to update meal', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteMeal(mealId: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/api/v1/meals/meals/${mealId}`, 'Failed to delete meal', {
      method: 'DELETE',
    });
  },

  addItem(mealId: string, payload: CreateMealItemDto): Promise<MealItemDto> {
    return requestJson(`/api/v1/meals/meals/${mealId}/items`, 'Failed to add food item', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  addBatchItems(mealId: string, items: CreateMealItemDto[]): Promise<MealItemDto[]> {
    return requestJson(`/api/v1/meals/${mealId}/items/batch`, 'Failed to add food items', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },

  updateItem(itemId: string, payload: UpdateMealItemDto): Promise<MealItemDto> {
    return requestJson(`/api/v1/meals/items/${itemId}`, 'Failed to update food item', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteItem(itemId: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/api/v1/meals/items/${itemId}`, 'Failed to remove food item', {
      method: 'DELETE',
    });
  },
};
