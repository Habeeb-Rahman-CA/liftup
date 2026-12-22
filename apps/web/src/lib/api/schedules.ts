import type {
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
} from '@liftup/types';
import { requestJson } from './client';

export const schedulesApi = {
  list(): Promise<WorkoutScheduleDto[]> {
    return requestJson('/api/v1/schedules', 'Failed to fetch workout schedule groups', {
      cache: 'no-store',
    });
  },

  create(payload: CreateSchedulePayload): Promise<WorkoutScheduleDto> {
    return requestJson('/api/v1/schedules', 'Failed to create workout schedule group', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(scheduleId: string, payload: UpdateSchedulePayload): Promise<WorkoutScheduleDto> {
    return requestJson(
      `/api/v1/schedules/${scheduleId}`,
      'Failed to update workout schedule group',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  activate(scheduleId: string): Promise<WorkoutScheduleDto> {
    return requestJson(
      `/api/v1/schedules/${scheduleId}/activate`,
      'Failed to activate workout schedule group',
      { method: 'PATCH' },
    );
  },

  delete(
    scheduleId: string,
  ): Promise<{ success: boolean; message: string; activeScheduleId: string }> {
    return requestJson(
      `/api/v1/schedules/${scheduleId}`,
      'Failed to delete workout schedule group',
      { method: 'DELETE' },
    );
  },

  getActiveSchedule(): Promise<WorkoutScheduleDto> {
    return requestJson('/api/v1/schedules/active', 'Failed to fetch weekly schedule', {
      cache: 'no-store',
    });
  },

  getTodayWorkout(): Promise<TodayWorkoutDto> {
    return requestJson('/api/v1/schedules/today', "Failed to fetch today's workout", {
      cache: 'no-store',
    });
  },

  updateDay(dayId: string, payload: UpdateDayPayload): Promise<WorkoutDayDto> {
    return requestJson(`/api/v1/schedules/days/${dayId}`, 'Failed to update workout day', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  assignExercise(dayId: string, payload: AssignExercisePayload): Promise<WorkoutDayExerciseDto> {
    return requestJson(
      `/api/v1/schedules/days/${dayId}/exercises`,
      'Failed to assign exercise to workout day',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  batchAssignExercises(
    dayId: string,
    payload: BatchAssignExercisesPayload,
  ): Promise<WorkoutDayExerciseDto[]> {
    return requestJson(
      `/api/v1/schedules/days/${dayId}/batch-exercises`,
      'Failed to assign exercises to workout day',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  updateAssignedExercise(
    assignedId: string,
    payload: UpdateAssignedExercisePayload,
  ): Promise<WorkoutDayExerciseDto> {
    return requestJson(
      `/api/v1/schedules/assigned-exercises/${assignedId}`,
      'Failed to update assigned exercise',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  removeAssignedExercise(assignedId: string): Promise<{ success: boolean; message: string }> {
    return requestJson(
      `/api/v1/schedules/assigned-exercises/${assignedId}`,
      'Failed to remove assigned exercise',
      { method: 'DELETE' },
    );
  },

  reorderDayExercises(
    dayId: string,
    payload: ReorderDayExercisesPayload,
  ): Promise<{ success: boolean; updatedCount: number }> {
    return requestJson(`/api/v1/schedules/days/${dayId}/reorder`, 'Failed to reorder exercises', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetToDefault(): Promise<WorkoutScheduleDto> {
    return requestJson('/api/v1/schedules/reset-default', 'Failed to reset schedule to default', {
      method: 'POST',
    });
  },
};
