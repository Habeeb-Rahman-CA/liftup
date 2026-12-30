'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { useActiveWorkout } from '@/context/active-workout-context';
import { schedulesApi, sessionsApi } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SkipWorkoutModal } from '@/components/workouts/skip-workout-modal';
import { LogRestModal } from '@/components/workouts/log-rest-modal';
import { getTodayWorkoutOverride } from '@/lib/today-workout-override';
import {
  Dumbbell,
  CheckCircle2,
  ArrowRight,
  ArrowLeftRight,
  BedDouble,
  Clock,
  Play,
  AlertCircle,
  FileText,
  Settings,
} from 'lucide-react';
import type { TodayWorkoutDto } from '@liftup/types';
import { formatDuration } from '@/lib/constants';

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { activeSession, startWorkout } = useActiveWorkout();
  const [todayData, setTodayData] = useState<TodayWorkoutDto | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [skipModalOpen, setSkipModalOpen] = useState(false);
  const [restModalOpen, setRestModalOpen] = useState(false);
  const [overrideDayId, setOverrideDayId] = useState<string | null>(null);

  // Hydrate today's temporary workout override set from Workout Schedule
  useEffect(() => {
    setOverrideDayId(getTodayWorkoutOverride(todayData?.scheduleId));
  }, [todayData?.scheduleId]);

  // Effective workout displayed for today (switched workout if chosen in Workout Schedule, else scheduled day)
  const effectiveToday = React.useMemo(() => {
    if (!todayData) return null;
    if (overrideDayId && todayData.availableWorkouts?.length) {
      const match = todayData.availableWorkouts.find(d => d.id === overrideDayId);
      if (match) return match;
    }
    return todayData.today;
  }, [todayData, overrideDayId]);

  const isSwitchedToday = Boolean(
    effectiveToday && todayData?.today && effectiveToday.id !== todayData.today.id,
  );

  const refreshTodayData = async () => {
    try {
      const data = await schedulesApi.getTodayWorkout();
      setTodayData(data);
    } catch (err) {
      console.error('Failed to reload today workout:', err);
    }
  };

  const handleSkipToday = async (data: {
    skipReason: string;
    note?: string;
    workoutDayId?: string;
  }) => {
    await sessionsApi.skip({
      workoutDayId: data.workoutDayId || effectiveToday?.id || todayData?.today?.id,
      skipReason: data.skipReason,
      note: data.note,
    });
    await refreshTodayData();
  };

  const handleLogRestToday = async (data: { note?: string; workoutDayId?: string }) => {
    await sessionsApi.logRest({
      workoutDayId: data.workoutDayId || effectiveToday?.id || todayData?.today?.id,
      note: data.note,
    });
    await refreshTodayData();
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?reason=session_expired');
    }
  }, [user, authLoading, router]);

  const fetchDashboardData = React.useCallback(async (allowRetry = true) => {
    setLoadError(null);
    try {
      const today = await schedulesApi.getTodayWorkout();
      setTodayData(today);
    } catch (err: any) {
      if (allowRetry && typeof navigator !== 'undefined' && navigator.onLine) {
        // Render cold-start recovery: retry once after a short delay
        await new Promise(resolve => setTimeout(resolve, 2500));
        return fetchDashboardData(false);
      }
      setLoadError(
        err?.message || 'Server is waking up or temporarily unreachable. Tap Retry to load.',
      );
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void fetchDashboardData(true);
    }
  }, [user, fetchDashboardData]);

  // Calculate completed workout stats if workout finished today
  const completedStats = React.useMemo(() => {
    if (!todayData?.completedToday) return null;
    let volume = 0;
    let totalCompletedSets = 0;

    todayData.completedToday.exerciseLogs?.forEach(log => {
      log.setLogs?.forEach(set => {
        if (set.completed) {
          totalCompletedSets++;
          const w = Number(set.weight) || 0;
          const r = Number(set.reps) || 0;
          volume += w * r;
        }
      });
    });

    return {
      volume: Math.round(volume * 10) / 10,
      completedSetsCount: totalCompletedSets,
      durationMinutes: todayData.completedToday.durationMinutes || 1,
      exerciseCount: todayData.completedToday.exerciseLogs?.length || 0,
    };
  }, [todayData?.completedToday]);

  if (authLoading || (loadingSchedule && !todayData) || !user) {
    return (
      <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 sm:space-y-6 pb-32 sm:pb-20 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="h-7 w-48 bg-zinc-800/80 rounded-xl" />
            <div className="h-4 w-64 bg-zinc-900 rounded-lg" />
          </div>
          <div className="h-6 w-24 bg-zinc-900 rounded-full" />
        </div>

        {/* Spotlight Card Skeleton */}
        <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 bg-zinc-800 rounded-md" />
            <div className="h-5 w-20 bg-zinc-800 rounded-full" />
          </div>
          <div className="space-y-2">
            <div className="h-6 w-40 bg-zinc-800 rounded-lg" />
            <div className="h-4 w-full max-w-md bg-zinc-800/60 rounded-md" />
          </div>
          <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-10 bg-zinc-950/80 rounded-xl border border-zinc-800/60" />
            ))}
          </div>
        </div>

        {/* Stat Cards Grid Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[1, 2, 3].map(i => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 space-y-2"
            />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 sm:space-y-6 pb-32 sm:pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">Dashboard</h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Overview of your daily training and workouts.
          </p>
        </div>
      </div>

      {loadError && !todayData && (
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-zinc-300">
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setLoadingSchedule(true);
              void fetchDashboardData(false);
            }}
            className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-8 px-3 rounded-xl shrink-0"
          >
            Retry
          </Button>
        </div>
      )}

      {/* TODAY'S WORKOUT */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald-950/50 via-zinc-900 to-zinc-950 border border-emerald-900/60 p-4 sm:p-5 relative overflow-hidden">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-emerald-400 truncate">
              {todayData?.completedToday
                ? todayData.completedToday.status === 'SKIPPED'
                  ? "Today's Status: Skipped"
                  : todayData.completedToday.status === 'REST'
                    ? "Today's Status: Rest Day"
                    : "Today's Completed Workout"
                : "Today's Workout Spotlight"}
            </span>
          </div>
          <span className="text-[9px] sm:text-[11px] text-zinc-400 font-mono shrink-0 whitespace-nowrap">
            {todayData?.todayDateFormatted || 'Today'}
          </span>
        </div>

        {todayData?.completedToday ? (
          todayData.completedToday.status === 'SKIPPED' ? (
            /* SKIPPED WORKOUT VIEW */
            <div className="space-y-3.5 animate-in fade-in duration-200">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-950/80 border border-amber-800/80 text-amber-400 mt-0.5">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-bold text-zinc-100">
                        {todayData.completedToday.name || "Today's Workout"}
                      </h2>
                      <Badge className="bg-amber-950 text-amber-300 border-amber-800 text-[10px] font-bold">
                        Skipped Today
                      </Badge>
                    </div>
                    {todayData.completedToday.skipReason && (
                      <p className="text-xs font-mono text-amber-400 mt-1 font-semibold">
                        Reason: {todayData.completedToday.skipReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link href="/history">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-zinc-800 bg-zinc-950 hover:bg-zinc-900 text-zinc-300 text-xs h-8 px-2.5 rounded-xl font-medium gap-1"
                    >
                      <span>History</span>
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
              </div>

              {todayData.completedToday.note && (
                <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-start gap-2 text-xs text-zinc-300">
                  <FileText className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-semibold text-zinc-200">Note:</strong>{' '}
                    {todayData.completedToday.note}
                  </span>
                </div>
              )}
            </div>
          ) : todayData.completedToday.status === 'REST' ? (
            /* REST DAY VIEW */
            <div className="space-y-3.5 animate-in fade-in duration-200">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-950/80 border border-purple-800/80 text-purple-400 mt-0.5">
                    <BedDouble className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-bold text-zinc-100">
                        {todayData.completedToday.name || 'Rest Day'}
                      </h2>
                      <Badge className="bg-purple-950 text-purple-300 border-purple-800 text-[10px] font-bold">
                        Rest Day Logged
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Recovery logged for today. Rest well!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link href="/history">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-zinc-800 bg-zinc-950 hover:bg-zinc-900 text-zinc-300 text-xs h-8 px-2.5 rounded-xl font-medium gap-1"
                    >
                      <span>History</span>
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
              </div>

              {todayData.completedToday.note && (
                <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-start gap-2 text-xs text-zinc-300">
                  <FileText className="h-3.5 w-3.5 text-purple-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-semibold text-zinc-200">Recovery:</strong>{' '}
                    {todayData.completedToday.note}
                  </span>
                </div>
              )}
            </div>
          ) : (
            /* COMPLETED WORKOUT DETAILED VIEW */
            <div className="space-y-3.5 animate-in fade-in duration-200">
              {/* Header */}
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <h2 className="text-base sm:text-xl font-bold text-zinc-100">
                      {todayData.completedToday.name || "Today's Workout"}
                    </h2>
                    <Badge className="bg-emerald-950 text-emerald-300 border-emerald-700 text-[9px] sm:text-[10px] font-medium gap-1 py-0.5 px-1.5 shrink-0">
                      <CheckCircle2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      Completed Today
                    </Badge>
                  </div>
                  {todayData.completedToday.note && (
                    <p className="text-xs text-zinc-400 mt-1 max-w-xl italic">
                      &ldquo;{todayData.completedToday.note}&rdquo;
                    </p>
                  )}
                </div>
              </div>

              {/* Metric Quick Stats Strip */}
              <div className="grid grid-cols-3 gap-2 py-2 border-y border-zinc-800/80 text-center">
                <div className="space-y-0.5">
                  <p className="text-[10px] text-zinc-500 font-medium uppercase font-mono">
                    Duration
                  </p>
                  <p className="text-xs sm:text-sm font-mono font-bold text-zinc-100">
                    {completedStats?.durationMinutes} mins
                  </p>
                </div>
                <div className="space-y-0.5">
                  <p className="text-[10px] text-zinc-500 font-medium uppercase font-mono">
                    Volume Lifted
                  </p>
                  <p className="text-xs sm:text-sm font-mono font-bold text-emerald-300">
                    {completedStats?.volume.toLocaleString()} kg
                  </p>
                </div>
                <div className="space-y-0.5">
                  <p className="text-[10px] text-zinc-500 font-medium uppercase font-mono">
                    Sets Done
                  </p>
                  <p className="text-xs sm:text-sm font-mono font-bold text-zinc-100">
                    {completedStats?.completedSetsCount} sets
                  </p>
                </div>
              </div>

              {/* Details of What Was Done (Exercise & Sets Breakdown) */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                  What You Accomplished Today ({todayData.completedToday.exerciseLogs?.length || 0}{' '}
                  Exercises)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {todayData.completedToday.exerciseLogs?.map((log, idx) => {
                    const completedSets = log.setLogs?.filter(s => s.completed) || [];
                    return (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-semibold text-xs text-zinc-100 truncate">
                            {idx + 1}. {log.exercise?.name || 'Exercise'}
                          </span>
                          <span className="text-[9px] uppercase font-mono text-zinc-500 shrink-0">
                            {log.exercise?.category}
                          </span>
                        </div>

                        {/* Set breakdown chips */}
                        <div className="flex flex-wrap gap-1">
                          {completedSets.length === 0 ? (
                            <span className="text-[10px] text-zinc-500 italic">No sets logged</span>
                          ) : (
                            completedSets.map((s, sIdx) => (
                              <span
                                key={s.id}
                                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                                  s.type === 'WARMUP'
                                    ? 'bg-amber-950/50 text-amber-300 border-amber-800/60'
                                    : 'bg-zinc-900 text-emerald-300 border-zinc-800'
                                }`}
                              >
                                {s.type === 'WARMUP' ? 'W: ' : `${sIdx + 1}: `}
                                {s.weight !== null && s.weight !== undefined
                                  ? `${s.weight}kg × `
                                  : ''}
                                {s.durationSeconds
                                  ? formatDuration(s.durationSeconds)
                                  : `${s.reps || 0}r`}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )
        ) : effectiveToday ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-zinc-100">
                    {effectiveToday.name}
                  </h2>
                  {effectiveToday.isRestDay ? (
                    <Badge className="bg-zinc-800 text-zinc-300 border-zinc-700 text-[10px] font-normal gap-1">
                      <BedDouble className="h-3 w-3" />
                      Rest &amp; Recovery
                    </Badge>
                  ) : (
                    <Badge className="bg-emerald-950 text-emerald-300 border-emerald-700 text-[10px] font-normal gap-1">
                      <Dumbbell className="h-3 w-3" />
                      {effectiveToday.exercises?.length || 0} Exercises
                    </Badge>
                  )}
                  {isSwitchedToday && (
                    <Badge className="bg-sky-950/80 text-sky-300 border-sky-800/80 text-[10px] font-normal gap-1">
                      <ArrowLeftRight className="h-2.5 w-2.5" />
                      Switched for today
                    </Badge>
                  )}
                </div>
                {effectiveToday.description && (
                  <p className="text-xs text-zinc-400 mt-1 max-w-xl line-clamp-2">
                    {effectiveToday.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {!effectiveToday.isRestDay && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSkipModalOpen(true)}
                      className="border-amber-900/60 bg-amber-950/30 hover:bg-amber-900/50 text-amber-300 text-xs h-8.5 px-3 rounded-xl font-medium gap-1 touch-manipulation active:scale-95"
                      title="Skip Today's Workout"
                    >
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Skip</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRestModalOpen(true)}
                      className="border-purple-900/60 bg-purple-950/30 hover:bg-purple-900/50 text-purple-300 text-xs h-8.5 px-3 rounded-xl font-medium gap-1 touch-manipulation active:scale-95"
                      title="Log Today as Rest Day"
                    >
                      <BedDouble className="h-3.5 w-3.5" />
                      <span>Rest</span>
                    </Button>
                  </>
                )}

                {!effectiveToday.isRestDay &&
                  (activeSession ? (
                    <Link href="/workouts/active">
                      <Button
                        size="sm"
                        className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-8.5 px-3.5 rounded-xl font-semibold gap-1.5 shadow-md touch-manipulation active:scale-95"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Resume Workout</span>
                      </Button>
                    </Link>
                  ) : (effectiveToday.exercises?.length || 0) === 0 ? (
                    <>
                      <Link href="/workouts">
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-emerald-700/60 bg-emerald-950/30 hover:bg-emerald-900/50 text-emerald-300 text-xs h-8.5 px-3 rounded-xl font-medium gap-1 touch-manipulation active:scale-95"
                        >
                          <Settings className="h-3.5 w-3.5" />
                          <span>Configure Routine</span>
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        onClick={() =>
                          startWorkout({
                            workoutDayId: effectiveToday.id,
                            name: effectiveToday.name,
                          })
                        }
                        className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-8.5 px-3.5 rounded-xl font-semibold gap-1.5 shadow-md touch-manipulation active:scale-95"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Start Workout</span>
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() =>
                        startWorkout({
                          workoutDayId: effectiveToday.id,
                          name: effectiveToday.name,
                        })
                      }
                      className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-8.5 px-3.5 rounded-xl font-semibold gap-1.5 shadow-md touch-manipulation active:scale-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Start Workout</span>
                    </Button>
                  ))}
              </div>
            </div>

            {/* Today's Exercise Preview Chips */}
            {!effectiveToday.isRestDay && (effectiveToday.exercises?.length || 0) > 0 && (
              <div className="pt-2 border-t border-zinc-800/80">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                  {effectiveToday.exercises!.slice(0, 4).map((ex, idx) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-zinc-950/80 border border-zinc-800/80 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-5 w-5 items-center justify-center rounded bg-zinc-900 text-zinc-400 font-mono text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-medium text-zinc-200 truncate text-[11px]">
                          {ex.exercise?.name}
                        </span>
                      </div>
                      <span className="text-[10px] text-emerald-400 font-mono shrink-0 ml-2">
                        {ex.exercise?.trackingType === 'TIME'
                          ? `${ex.targetSets} × ${formatDuration(
                              ex.targetDurationSeconds ?? ex.exercise?.defaultDurationSeconds ?? 60,
                            )}`
                          : `${ex.targetSets} × ${ex.targetRepsMin}-${ex.targetRepsMax}`}
                      </span>
                    </div>
                  ))}
                  {(effectiveToday.exercises?.length || 0) > 4 && (
                    <div className="sm:col-span-2 text-center text-[10px] text-zinc-500 pt-0.5">
                      + {(effectiveToday.exercises?.length || 0) - 4} more exercises in today&apos;s
                      routine
                    </div>
                  )}
                </div>
              </div>
            )}

            {!effectiveToday.isRestDay && (effectiveToday.exercises?.length || 0) === 0 && (
              <div className="pt-2 border-t border-zinc-800/80">
                <div className="p-3 rounded-xl bg-zinc-950/60 border border-amber-900/40 text-xs text-zinc-400 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Dumbbell className="h-4 w-4 text-amber-400 shrink-0" />
                    <span className="truncate">
                      No exercises added to this routine day yet. Start an empty workout or
                      configure your routine.
                    </span>
                  </div>
                  <Link href="/workouts" className="shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-xs text-amber-400 hover:text-amber-300 hover:bg-amber-950/40 h-7 px-2 font-medium"
                    >
                      Configure Routine &rarr;
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {effectiveToday.isRestDay && (
              <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80 text-xs text-zinc-400 flex items-center gap-2.5">
                <BedDouble className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>
                  Today is scheduled for active recovery. Rest, hydrate, sleep well, and prepare for
                  upcoming workouts.
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500">No scheduled routine for today.</p>
        )}
      </div>

      {/* Skip Workout Modal */}
      <SkipWorkoutModal
        isOpen={skipModalOpen}
        workoutTitle={effectiveToday?.name || 'Workout Session'}
        workoutDayId={effectiveToday?.id}
        onClose={() => setSkipModalOpen(false)}
        onSkip={handleSkipToday}
      />

      {/* Log Rest Day Modal */}
      <LogRestModal
        isOpen={restModalOpen}
        dayTitle={effectiveToday?.name || 'Rest Day'}
        workoutDayId={effectiveToday?.id}
        onClose={() => setRestModalOpen(false)}
        onLogRest={handleLogRestToday}
      />
    </main>
  );
}
