'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { sessionsApi, schedulesApi, exercisesApi } from '@/lib/api-client';
import { Button, ErrorBanner, ConfirmDialog, IconActionButton } from '@/components/ui';
import { CalendarEntryModal } from '@/components/calendar/calendar-entry-modal';
import { ChevronLeft, ChevronRight, Loader2, Flame, Target } from 'lucide-react';
import type {
  CalendarMonthResponseDto,
  CalendarDayEntryDto,
  CalendarDayStatus,
  UpsertCalendarEntryPayload,
  WorkoutScheduleDto,
  ExerciseDto,
} from '@liftup/types';

const WEEKDAY_HEADERS = [
  { label: 'Mon', weekend: false },
  { label: 'Tue', weekend: false },
  { label: 'Wed', weekend: false },
  { label: 'Thu', weekend: false },
  { label: 'Fri', weekend: false },
  { label: 'Sat', weekend: true },
  { label: 'Sun', weekend: true },
];

const STATUS_META: Record<
  CalendarDayStatus,
  {
    label: string;
    shortLabel: string;
    dot: string;
    circleTint: string;
    desktopPill: string;
  }
> = {
  COMPLETED: {
    label: 'Worked Out',
    shortLabel: 'Done',
    dot: 'bg-emerald-400',
    circleTint: 'bg-emerald-500/15 text-emerald-200 font-semibold ring-1 ring-emerald-500/35',
    desktopPill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  PARTIALLY_COMPLETED: {
    label: 'Partially Completed',
    shortLabel: 'Partial',
    dot: 'bg-sky-400',
    circleTint: 'bg-sky-500/15 text-sky-200 font-semibold ring-1 ring-sky-500/35',
    desktopPill: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  SKIPPED: {
    label: 'Skipped',
    shortLabel: 'Skipped',
    dot: 'bg-amber-400',
    circleTint: 'bg-amber-500/15 text-amber-200 font-semibold ring-1 ring-amber-500/35',
    desktopPill: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  REST: {
    label: 'Rest Day',
    shortLabel: 'Rest',
    dot: 'bg-purple-400',
    circleTint: 'bg-purple-500/15 text-purple-200 font-semibold ring-1 ring-purple-500/35',
    desktopPill: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  NOT_WORKED_OUT: {
    label: 'Not Worked Out',
    shortLabel: 'Missed',
    dot: 'bg-rose-400',
    circleTint: 'bg-rose-500/15 text-rose-200 font-semibold ring-1 ring-rose-500/35',
    desktopPill: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

interface CalendarGridCell {
  dateKey: string;
  dayNum: number;
  year: number;
  month: number;
  inCurrentMonth: boolean;
  isWeekend: boolean;
}

function formatDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const todayKey = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const initialDate = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth() + 1); // 1-12
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const [calendarData, setCalendarData] = useState<CalendarMonthResponseDto | null>(null);
  const [schedules, setSchedules] = useState<WorkoutScheduleDto[]>([]);
  const [allExercises, setAllExercises] = useState<ExerciseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  const loadMonth = useCallback(async (year: number, month: number) => {
    setError(null);
    setLoading(true);
    try {
      const data = await sessionsApi.getCalendarMonth(year, month);
      setCalendarData(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load workout calendar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    sessionsApi
      .getCalendarMonth(viewYear, viewMonth)
      .then(data => {
        if (!cancelled) {
          setCalendarData(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load workout calendar');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, viewYear, viewMonth]);

  // Load schedules & exercise catalog once for the entry modal
  useEffect(() => {
    if (!user) return;
    Promise.all([schedulesApi.list().catch(() => []), exercisesApi.getAll().catch(() => [])]).then(
      ([scheduleList, exerciseList]) => {
        setSchedules(scheduleList);
        setAllExercises(exerciseList);
      },
    );
  }, [user]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear(y => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear(y => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth() + 1);
    setSelectedDate(todayKey);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) {
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) {
        handleNextMonth();
      } else {
        handlePrevMonth();
      }
    }
  };

  // Clicking an active-month date opens the popup directly; out-of-month dates navigate to that month
  const handleDateClick = (cell: CalendarGridCell) => {
    if (!cell.inCurrentMonth) {
      setViewYear(cell.year);
      setViewMonth(cell.month);
      setSelectedDate(cell.dateKey);
      return;
    }
    setSelectedDate(cell.dateKey);
    setEntryModalOpen(true);
  };

  const handleSaveEntry = async (date: string, payload: UpsertCalendarEntryPayload) => {
    await sessionsApi.upsertCalendarEntry(date, payload);
    await loadMonth(viewYear, viewMonth);
  };

  const handleDeleteEntry = async () => {
    if (!selectedDate) return;
    setIsDeleting(true);
    setError(null);
    try {
      await sessionsApi.deleteCalendarEntry(selectedDate);
      setDeleteConfirmOpen(false);
      await loadMonth(viewYear, viewMonth);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete workout entry');
    } finally {
      setIsDeleting(false);
    }
  };

  const calendarWeeks = useMemo<CalendarGridCell[][]>(() => {
    const firstDayJs = new Date(viewYear, viewMonth - 1, 1).getDay();
    const leadingCount = firstDayJs === 0 ? 6 : firstDayJs - 1;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

    const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();

    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
    const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear;

    const cells: CalendarGridCell[] = [];

    for (let i = leadingCount - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const col = cells.length % 7;
      cells.push({
        dateKey: formatDateKey(prevYear, prevMonth, dayNum),
        dayNum,
        year: prevYear,
        month: prevMonth,
        inCurrentMonth: false,
        isWeekend: col >= 5,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const col = cells.length % 7;
      cells.push({
        dateKey: formatDateKey(viewYear, viewMonth, d),
        dayNum: d,
        year: viewYear,
        month: viewMonth,
        inCurrentMonth: true,
        isWeekend: col >= 5,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailingCount = 7 - remainder;
      for (let d = 1; d <= trailingCount; d++) {
        const col = cells.length % 7;
        cells.push({
          dateKey: formatDateKey(nextYear, nextMonth, d),
          dayNum: d,
          year: nextYear,
          month: nextMonth,
          inCurrentMonth: false,
          isWeekend: col >= 5,
        });
      }
    }

    const weeks: CalendarGridCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [viewYear, viewMonth]);

  const monthName = useMemo(() => {
    return new Date(viewYear, viewMonth - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
    });
  }, [viewYear, viewMonth]);

  const isViewingCurrentMonth =
    viewYear === initialDate.getFullYear() && viewMonth === initialDate.getMonth() + 1;

  const selectedDayEntry: CalendarDayEntryDto | null = calendarData?.days?.[selectedDate] || null;

  const selectedDateFormatted = useMemo(() => {
    try {
      const [y, m, d] = selectedDate.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  // Derive monthly consistency & best streak from calendarData
  const monthlyStats = useMemo(() => {
    const daysMap = calendarData?.days || {};
    const sortedKeys = Object.keys(daysMap).sort();

    let plannedWorkouts = 0;
    let bestStreak = 0;
    let currentStreak = 0;

    for (const dateKey of sortedKeys) {
      const entry = daysMap[dateKey];
      if (!entry) continue;

      if (entry.scheduledDay && !entry.scheduledDay.isRestDay) {
        plannedWorkouts += 1;
      }

      if (entry.status === 'COMPLETED' || entry.status === 'PARTIALLY_COMPLETED') {
        currentStreak += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
      } else if (
        entry.status !== 'REST' &&
        !(entry.status === null && entry.scheduledDay?.isRestDay)
      ) {
        currentStreak = 0;
      }
    }

    const activeWorkouts =
      (calendarData?.summary?.workedOut || 0) + (calendarData?.summary?.partiallyCompleted || 0);
    const consistencyPct =
      plannedWorkouts > 0 ? Math.min(100, Math.round((activeWorkouts / plannedWorkouts) * 100)) : 0;

    return {
      activeWorkouts,
      plannedWorkouts,
      consistencyPct,
      bestStreak,
    };
  }, [calendarData]);

  if (authLoading || !user) {
    return (
      <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 pb-32 sm:pb-20 animate-pulse">
        <div className="h-[420px] bg-zinc-900/80 border border-zinc-800 rounded-2xl" />
      </main>
    );
  }

  const summaryItems = calendarData?.summary
    ? ([
        { key: 'COMPLETED', value: calendarData.summary.workedOut },
        { key: 'PARTIALLY_COMPLETED', value: calendarData.summary.partiallyCompleted },
        { key: 'SKIPPED', value: calendarData.summary.skipped },
        { key: 'REST', value: calendarData.summary.restDay },
        { key: 'NOT_WORKED_OUT', value: calendarData.summary.notWorkedOut },
      ] as const)
    : [];

  return (
    <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 pb-32 sm:pb-20">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {/* Mobile-First Native Calendar Card */}
      <section
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden"
      >
        {/* Month Header Toolbar */}
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-100 truncate">
              {monthName}
            </h1>
            <span className="text-base sm:text-lg font-mono text-zinc-500">{viewYear}</span>
            {loading && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400 self-center ml-0.5 shrink-0" />
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isViewingCurrentMonth && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleJumpToday}
                className="border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-emerald-300 text-xs h-8 px-2.5 rounded-xl"
              >
                Today
              </Button>
            )}

            <IconActionButton
              variant="outline"
              size="md"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              title="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </IconActionButton>
            <IconActionButton
              variant="outline"
              size="md"
              onClick={handleNextMonth}
              aria-label="Next month"
              title="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </IconActionButton>
          </div>
        </div>

        {/* Weekday Column Labels */}
        <div className="grid grid-cols-7 px-2 sm:px-3 pb-2 border-b border-zinc-800/80">
          {WEEKDAY_HEADERS.map(day => (
            <div
              key={day.label}
              className={`text-center text-[11px] font-mono uppercase tracking-wider ${
                day.weekend ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              {day.label}
            </div>
          ))}
        </div>

        {/* Week Rows */}
        <div className="divide-y divide-zinc-800/50 px-1.5 sm:px-3">
          {calendarWeeks.map((week, weekIdx) => (
            <div key={weekIdx} className="grid grid-cols-7">
              {week.map(cell => {
                const entry = cell.inCurrentMonth ? calendarData?.days?.[cell.dateKey] : undefined;
                const statusMeta = entry?.status ? STATUS_META[entry.status] : null;
                const isToday = cell.dateKey === todayKey;

                const hasPlannedWorkout =
                  !statusMeta && Boolean(entry?.scheduledDay) && !entry?.scheduledDay?.isRestDay;

                const desktopLabel =
                  entry?.session?.name || (statusMeta ? statusMeta.shortLabel : null);

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => handleDateClick(cell)}
                    className="py-2.5 sm:py-3 px-0.5 sm:px-1.5 rounded-xl flex flex-col items-center justify-start gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400"
                  >
                    {/* Date Circle */}
                    <span
                      className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full flex items-center justify-center text-xs sm:text-sm font-mono transition-colors ${
                        isToday
                          ? 'bg-emerald-500 text-zinc-950 font-bold shadow-sm shadow-emerald-500/30'
                          : !cell.inCurrentMonth
                            ? 'text-zinc-600/55'
                            : statusMeta
                              ? statusMeta.circleTint
                              : cell.isWeekend
                                ? 'text-zinc-400 hover:bg-zinc-800/70'
                                : 'text-zinc-200 hover:bg-zinc-800/70'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    {/* Mobile: crisp status dot/bar; Desktop: mini pill */}
                    <div className="h-2 sm:h-5 flex items-center justify-center w-full">
                      {statusMeta ? (
                        <>
                          <span
                            className={`sm:hidden h-1.5 ${
                              entry?.status === 'COMPLETED' ? 'w-3.5' : 'w-1.5'
                            } rounded-full ${statusMeta.dot}`}
                          />
                          <span
                            className={`hidden sm:inline-block max-w-full truncate px-1.5 py-0.5 rounded-md border text-[10px] leading-none font-medium ${statusMeta.desktopPill}`}
                          >
                            {desktopLabel}
                          </span>
                        </>
                      ) : hasPlannedWorkout ? (
                        <span className="h-1 w-1 rounded-full bg-zinc-700" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Compact Status Legend & Monthly Counts */}
        {summaryItems.length > 0 && (
          <div className="px-2.5 py-1.5 sm:px-4 border-t border-zinc-800/80 bg-zinc-950/45 grid grid-cols-5 gap-1">
            {summaryItems.map(item => {
              const meta = STATUS_META[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-center gap-1 text-[10px] leading-none min-w-0"
                  title={meta.label}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot} shrink-0`} />
                  <span className="text-zinc-400 truncate">{meta.shortLabel}</span>
                  <span className="font-mono font-semibold text-zinc-200">{item.value}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Monthly Overview Strip */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800/90 p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              <Target className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>Consistency</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-lg sm:text-xl font-mono font-bold text-zinc-100 leading-none">
                {monthlyStats.consistencyPct}%
              </p>
              <p className="text-[11px] font-mono text-zinc-500">
                {monthlyStats.activeWorkouts}/{monthlyStats.plannedWorkouts || 0} planned
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>Best Streak</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-lg sm:text-xl font-mono font-bold text-zinc-100 leading-none">
                {monthlyStats.bestStreak}
                <span className="text-xs font-normal text-zinc-500 ml-0.5">d</span>
              </p>
              <p className="text-[11px] text-zinc-500">in {monthName.slice(0, 3)}</p>
            </div>
          </div>
        </div>

        {/* Monthly Consistency Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-zinc-950 overflow-hidden border border-zinc-800/70">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${monthlyStats.consistencyPct}%` }}
          />
        </div>
      </section>

      {/* Add / Edit Entry Popup */}
      <CalendarEntryModal
        isOpen={entryModalOpen}
        date={selectedDate}
        dayEntry={selectedDayEntry}
        schedules={schedules}
        allExercises={allExercises}
        onClose={() => setEntryModalOpen(false)}
        onSave={handleSaveEntry}
        onRequestDelete={() => {
          setEntryModalOpen(false);
          setDeleteConfirmOpen(true);
        }}
      />

      {/* Delete Entry Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title="Delete Workout Entry?"
        variant="danger"
        confirmLabel="Delete"
        isLoading={isDeleting}
        onConfirm={handleDeleteEntry}
        onClose={() => {
          if (!isDeleting) setDeleteConfirmOpen(false);
        }}
        description={
          <div>
            Are you sure you want to delete the recorded entry for{' '}
            <strong className="text-zinc-100">{selectedDateFormatted}</strong>? This will not change
            your weekly workout schedule.
          </div>
        }
      />
    </main>
  );
}
