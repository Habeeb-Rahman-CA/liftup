const OVERRIDE_STORAGE_KEY = 'liftup_today_workout_override';

interface StoredTodayOverride {
  date?: string;
  scheduleId?: string;
  workoutDayId?: string;
}

function getTodayDateKey(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function getTodayWorkoutOverride(scheduleId?: string | null): string | null {
  if (typeof window === 'undefined' || !scheduleId) return null;
  try {
    const raw = window.localStorage.getItem(OVERRIDE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTodayOverride;
    if (
      parsed.date === getTodayDateKey() &&
      parsed.scheduleId === scheduleId &&
      parsed.workoutDayId
    ) {
      return parsed.workoutDayId;
    }
    window.localStorage.removeItem(OVERRIDE_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function setTodayWorkoutOverride(
  scheduleId: string | null | undefined,
  workoutDayId: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    if (!workoutDayId || !scheduleId) {
      window.localStorage.removeItem(OVERRIDE_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      OVERRIDE_STORAGE_KEY,
      JSON.stringify({
        date: getTodayDateKey(),
        scheduleId,
        workoutDayId,
      }),
    );
  } catch {
    // Ignore storage errors
  }
}
