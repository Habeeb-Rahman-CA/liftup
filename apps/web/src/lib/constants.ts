export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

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
