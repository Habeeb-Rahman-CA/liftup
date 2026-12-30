/**
 * Shared timezone-aware calendar date helpers for workout sessions & progression.
 */

export function formatDateInTimezone(
  date: Date,
  timezone?: string | null,
): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getSessionDateKey(
  session: {
    calendarDate?: string | null;
    endedAt?: Date | null;
    startedAt?: Date | null;
    createdAt: Date;
  },
  timezone?: string | null,
): string {
  if (
    session.calendarDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(session.calendarDate)
  ) {
    return session.calendarDate;
  }
  const refDate = session.endedAt || session.startedAt || session.createdAt;
  return formatDateInTimezone(new Date(refDate), timezone);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}
