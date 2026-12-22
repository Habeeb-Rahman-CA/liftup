import type { ExerciseProgressionDto, ProgressOverviewDto } from '@liftup/types';
import { requestJson } from './client';

export const progressionApi = {
  getOverview(): Promise<ProgressOverviewDto> {
    return requestJson('/api/v1/progression/overview', 'Failed to load progress overview', {
      cache: 'no-store',
    });
  },

  getExerciseProgression(exerciseId: string): Promise<ExerciseProgressionDto> {
    return requestJson(
      `/api/v1/progression/exercise/${exerciseId}`,
      'Failed to load exercise progression',
      { cache: 'no-store' },
    );
  },
};
