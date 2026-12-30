import type { CalendarDayStatus } from '@liftup/types';

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const WORKOUT_DAY_STATUS_ORDER: readonly CalendarDayStatus[] = [
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'SKIPPED',
  'REST',
  'NOT_WORKED_OUT',
] as const;

export const WORKOUT_DAY_STATUS_META: Record<
  CalendarDayStatus,
  {
    label: string;
    shortLabel: string;
    dot: string;
    bar: string;
    circleTint: string;
    pill: string;
  }
> = {
  COMPLETED: {
    label: 'Worked Out',
    shortLabel: 'Done',
    dot: 'bg-emerald-400',
    bar: 'bg-emerald-500 shadow-sm shadow-emerald-500/40',
    circleTint: 'bg-emerald-500/15 text-emerald-200 font-semibold ring-1 ring-emerald-500/35',
    pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  PARTIALLY_COMPLETED: {
    label: 'Partially Completed',
    shortLabel: 'Partial',
    dot: 'bg-sky-400',
    bar: 'bg-sky-500 shadow-sm shadow-sky-500/40',
    circleTint: 'bg-sky-500/15 text-sky-200 font-semibold ring-1 ring-sky-500/35',
    pill: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  SKIPPED: {
    label: 'Skipped',
    shortLabel: 'Skipped',
    dot: 'bg-amber-400',
    bar: 'bg-amber-400 shadow-sm shadow-amber-400/30',
    circleTint: 'bg-amber-500/15 text-amber-200 font-semibold ring-1 ring-amber-500/35',
    pill: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  REST: {
    label: 'Rest Day',
    shortLabel: 'Rest',
    dot: 'bg-purple-400',
    bar: 'bg-purple-400 shadow-sm shadow-purple-400/30',
    circleTint: 'bg-purple-500/15 text-purple-200 font-semibold ring-1 ring-purple-500/35',
    pill: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  NOT_WORKED_OUT: {
    label: 'Not Worked Out',
    shortLabel: 'Missed',
    dot: 'bg-rose-400',
    bar: 'bg-rose-400 shadow-sm shadow-rose-400/30',
    circleTint: 'bg-rose-500/15 text-rose-200 font-semibold ring-1 ring-rose-500/35',
    pill: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

/**
 * Format duration in seconds into a concise readable string (e.g., 45 -> "45s", 90 -> "1m 30s", 1200 -> "20m").
 */
export function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '0s';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}
