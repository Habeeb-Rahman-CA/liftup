'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { schedulesApi } from '@/lib/api-client';
import {
  Button,
  Badge,
  ConfirmDialog,
  FloatingActionButton,
  ErrorBanner,
  FilterChips,
  EditButton,
  DeleteButton,
  ExpandableCard,
} from '@/components/ui';
import { DAY_NAMES, formatDuration } from '@/lib/constants';
import { AssignExerciseModal } from '@/components/workouts/assign-exercise-modal';
import { EditAssignedExerciseModal } from '@/components/workouts/edit-assigned-exercise-modal';
import { EditDayModal } from '@/components/workouts/edit-day-modal';
import { ScheduleGroupModal } from '@/components/workouts/schedule-group-modal';
import { SwitchWorkoutModal } from '@/components/workouts/switch-workout-modal';
import { getTodayWorkoutOverride, setTodayWorkoutOverride } from '@/lib/today-workout-override';
import {
  Dumbbell,
  Plus,
  Trash2,
  Edit2,
  Settings,
  ChevronDown,
  ChevronUp,
  BedDouble,
  CheckCircle2,
  Loader2,
  Layers,
  ArrowLeftRight,
  RotateCcw,
} from 'lucide-react';
import type {
  WorkoutScheduleDto,
  CreateSchedulePayload,
  UpdateSchedulePayload,
  WorkoutDayDto,
  WorkoutDayExerciseDto,
  AssignExercisePayload,
  UpdateAssignedExercisePayload,
  UpdateDayPayload,
} from '@liftup/types';

export default function WorkoutsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  // State
  const [schedules, setSchedules] = useState<WorkoutScheduleDto[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  // All workdays closed by default
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});

  // Modals state
  const [assignModalDay, setAssignModalDay] = useState<WorkoutDayDto | null>(null);
  const [editDayModalDay, setEditDayModalDay] = useState<WorkoutDayDto | null>(null);
  const [editAssignedModalItem, setEditAssignedModalItem] = useState<{
    item: WorkoutDayExerciseDto;
    dayName: string;
  } | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<WorkoutScheduleDto | null>(null);
  const [switchTodayModalOpen, setSwitchTodayModalOpen] = useState(false);
  const [todayOverrideId, setTodayOverrideId] = useState<string | null>(null);

  // Delete Confirmation
  const [deleteAssignedConfirm, setDeleteAssignedConfirm] = useState<{
    id: string;
    name: string;
    dayName: string;
  } | null>(null);
  const [isDeletingAssigned, setIsDeletingAssigned] = useState(false);

  const [deleteGroupConfirm, setDeleteGroupConfirm] = useState<WorkoutScheduleDto | null>(null);
  const [isDeletingGroup, setIsDeletingGroup] = useState(false);

  // Derived currently selected schedule
  const schedule = useMemo(() => {
    if (schedules.length === 0) return null;
    if (selectedScheduleId) {
      const match = schedules.find(s => s.id === selectedScheduleId);
      if (match) return match;
    }
    return schedules.find(s => s.isActive) || schedules[0];
  }, [schedules, selectedScheduleId]);

  const todayDayOfWeek = useMemo(() => new Date().getDay(), []);

  const scheduledTodayDay = useMemo(() => {
    if (!schedule?.days) return null;
    return schedule.days.find(d => d.dayOfWeek === todayDayOfWeek) || null;
  }, [schedule, todayDayOfWeek]);

  const availableWorkoutsInSchedule = useMemo(() => {
    return (schedule?.days || []).filter(d => !d.isRestDay);
  }, [schedule]);

  useEffect(() => {
    if (schedule?.isActive) {
      setTodayOverrideId(getTodayWorkoutOverride(schedule.id));
    } else {
      setTodayOverrideId(null);
    }
  }, [schedule?.id, schedule?.isActive]);

  const effectiveTodayDay = useMemo(() => {
    if (!schedule?.isActive) return null;
    if (todayOverrideId) {
      const match = availableWorkoutsInSchedule.find(d => d.id === todayOverrideId);
      if (match) return match;
    }
    return scheduledTodayDay;
  }, [schedule?.isActive, todayOverrideId, availableWorkoutsInSchedule, scheduledTodayDay]);

  const isTodaySwitched = Boolean(
    schedule?.isActive &&
    effectiveTodayDay &&
    scheduledTodayDay &&
    effectiveTodayDay.id !== scheduledTodayDay.id,
  );

  const handleSelectTodayWorkout = (workoutDayId: string | null) => {
    if (!schedule?.isActive) return;
    setTodayOverrideId(workoutDayId);
    setTodayWorkoutOverride(schedule.id, workoutDayId);
  };

  // Auth Protection
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  // Load All Schedule Groups
  const loadData = useCallback(async (preferredId?: string) => {
    setError(null);
    try {
      const list = await schedulesApi.list();
      setSchedules(list);
      setSelectedScheduleId(prev => {
        if (preferredId && list.some(s => s.id === preferredId)) return preferredId;
        if (prev && list.some(s => s.id === prev)) return prev;
        return list.find(s => s.isActive)?.id || list[0]?.id || null;
      });
    } catch (err: any) {
      setError(err.message || 'Failed to load workout schedules');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  // Group CRUD & Activation Handlers
  const handleCreateGroup = async (payload: CreateSchedulePayload) => {
    const created = await schedulesApi.create(payload);
    setExpandedDays({});
    await loadData(created.id);
  };

  const handleUpdateGroup = async (scheduleId: string, payload: UpdateSchedulePayload) => {
    await schedulesApi.update(scheduleId, payload);
    await loadData(scheduleId);
  };

  const handleActivateGroup = async (scheduleId: string) => {
    try {
      setActivatingId(scheduleId);
      setError(null);
      await schedulesApi.activate(scheduleId);
      await loadData(scheduleId);
    } catch (err: any) {
      setError(err.message || 'Failed to set active schedule group');
    } finally {
      setActivatingId(null);
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!deleteGroupConfirm) return;
    try {
      setIsDeletingGroup(true);
      setError(null);
      const res = await schedulesApi.delete(deleteGroupConfirm.id);
      setDeleteGroupConfirm(null);
      setExpandedDays({});
      await loadData(res.activeScheduleId);
    } catch (err: any) {
      setError(err.message || 'Failed to delete schedule group');
    } finally {
      setIsDeletingGroup(false);
    }
  };

  // Toggle Day Expansion
  const toggleDayExpansion = (dayId: string) => {
    setExpandedDays(prev => ({
      ...prev,
      [dayId]: !prev[dayId],
    }));
  };

  // Handlers for Day modifications
  const handleSaveDay = async (dayId: string, payload: UpdateDayPayload) => {
    await schedulesApi.updateDay(dayId, payload);
    await loadData();
  };

  // Handlers for Exercise Assignments
  const handleAssignExercises = async (payloads: AssignExercisePayload[]) => {
    if (!assignModalDay) return;
    await schedulesApi.batchAssignExercises(assignModalDay.id, { exercises: payloads });
    // Expand the day we just assigned to
    setExpandedDays(prev => ({ ...prev, [assignModalDay.id]: true }));
    await loadData();
  };

  const handleSaveAssignedExercise = async (
    assignedId: string,
    payload: UpdateAssignedExercisePayload,
  ) => {
    await schedulesApi.updateAssignedExercise(assignedId, payload);
    await loadData();
  };

  const handleConfirmDeleteAssigned = async () => {
    if (!deleteAssignedConfirm) return;
    const target = deleteAssignedConfirm;
    try {
      setIsDeletingAssigned(true);
      await schedulesApi.removeAssignedExercise(target.id);

      // Optimistically update local schedules state immediately
      setSchedules(prev =>
        prev.map(s =>
          s.id !== schedule?.id
            ? s
            : {
                ...s,
                days: (s.days || []).map(day => ({
                  ...day,
                  exercises: (day.exercises || []).filter(ex => ex.id !== target.id),
                })),
              },
        ),
      );

      setDeleteAssignedConfirm(null);
      setIsDeletingAssigned(false);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to remove exercise');
      setIsDeletingAssigned(false);
    }
  };

  // Reorder exercises up/down within day
  const handleMoveExercise = async (
    day: WorkoutDayDto,
    index: number,
    direction: 'up' | 'down',
  ) => {
    const exercises = [...(day.exercises || [])];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= exercises.length) return;

    // Swap
    const temp = exercises[index];
    exercises[index] = exercises[targetIndex];
    exercises[targetIndex] = temp;

    const payload = {
      items: exercises.map((item, idx) => ({
        id: item.id,
        orderIndex: idx + 1,
      })),
    };

    await schedulesApi.reorderDayExercises(day.id, payload);
    await loadData();
  };

  // Compute total weekly stats
  const weeklyStats = useMemo(() => {
    if (!schedule?.days) return { workoutDays: 0, restDays: 0, totalExercises: 0 };
    let workoutDays = 0;
    let restDays = 0;
    let totalExercises = 0;

    schedule.days.forEach(d => {
      if (d.isRestDay) {
        restDays++;
      } else {
        workoutDays++;
      }
      totalExercises += d.exercises?.length || 0;
    });

    return { workoutDays, restDays, totalExercises };
  }, [schedule]);

  if (authLoading || (loading && !schedule)) {
    return (
      <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 sm:space-y-6 pb-32 sm:pb-20 animate-pulse">
        {/* Header Skeleton */}
        <div className="space-y-2">
          <div className="h-7 w-48 bg-zinc-800/80 rounded-xl" />
          <div className="h-4 w-64 bg-zinc-900 rounded-lg" />
        </div>

        {/* Schedule Summary Card Skeleton */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 space-y-3">
          <div className="h-6 w-40 bg-zinc-800 rounded-lg" />
          <div className="h-4 w-52 bg-zinc-800/60 rounded-md" />
        </div>

        {/* Days Accordions Skeleton */}
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div
              key={i}
              className="h-16 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4"
            />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 sm:space-y-6 pb-32 sm:pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
            Workout Schedule
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Switch between workout groups (e.g. Gym, Home) and customize each 7-day split.
          </p>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* SCHEDULE GROUP SWITCHER TABS & SELECTED GROUP HEADER                  */}
      {/* --------------------------------------------------------------------- */}
      {schedules.length > 0 && schedule && (
        <div className="space-y-3">
          {/* Horizontal Group Tabs */}
          <FilterChips
            value={schedule.id}
            onChange={id => {
              setSelectedScheduleId(id);
              setExpandedDays({});
            }}
            options={schedules.map(group => ({
              value: group.id,
              label: group.name,
              activeDot: group.isActive,
              badgeText: group.isActive ? 'Active' : undefined,
            }))}
          />

          {/* Selected Group Card — Clean 2-Zone Layout */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden">
            {/* Top Zone: Identity + Group Actions */}
            <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-950/70 border border-emerald-900/80 text-emerald-400 shrink-0">
                  <Layers className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-semibold text-zinc-100 truncate">
                      {schedule.name}
                    </h2>
                    {schedule.isActive ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-900/80 bg-emerald-950/60 text-emerald-400 text-[10px] font-medium px-1.5 py-0 shrink-0"
                      >
                        Active
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-zinc-800 bg-zinc-950 text-zinc-500 text-[10px] font-normal px-1.5 py-0 shrink-0"
                      >
                        Inactive
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                    {weeklyStats.workoutDays}d • {weeklyStats.totalExercises} exercises
                    {schedule.description ? ` • ${schedule.description}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!schedule.isActive && (
                  <Button
                    size="sm"
                    disabled={activatingId === schedule.id}
                    onClick={() => handleActivateGroup(schedule.id)}
                    className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-8.5 px-3 rounded-xl gap-1.5 font-medium touch-manipulation active:scale-95"
                  >
                    {activatingId === schedule.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>Set Active</span>
                  </Button>
                )}

                <EditButton
                  variant="outline"
                  size="md"
                  onClick={() => {
                    setEditingGroup(schedule);
                    setGroupModalOpen(true);
                  }}
                  title="Edit group name & description"
                />

                {schedules.length > 1 && (
                  <DeleteButton
                    variant="outline"
                    size="md"
                    onClick={() => setDeleteGroupConfirm(schedule)}
                    title="Delete group"
                  />
                )}
              </div>
            </div>

            {/* Bottom Strip: Today's Active Workout & Quick Switch */}
            {schedule.isActive && availableWorkoutsInSchedule.length > 1 && (
              <div className="px-3.5 sm:px-4 py-2.5 border-t border-zinc-800/80 bg-zinc-950/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 text-xs">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isTodaySwitched ? 'bg-sky-400' : 'bg-emerald-400'
                    }`}
                  />
                  <span className="text-zinc-500 shrink-0">Today:</span>
                  <span
                    className={`font-semibold truncate ${
                      isTodaySwitched ? 'text-sky-300' : 'text-zinc-200'
                    }`}
                  >
                    {effectiveTodayDay?.name || 'Rest Day'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isTodaySwitched && (
                    <button
                      type="button"
                      onClick={() => handleSelectTodayWorkout(null)}
                      className="h-7 px-2 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      title="Reset to originally scheduled workout"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSwitchTodayModalOpen(true)}
                    className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-emerald-300 text-[11px] h-7 px-2.5 rounded-lg gap-1.5 font-medium touch-manipulation active:scale-95"
                    title="Switch today's workout without changing your weekly schedule"
                  >
                    <ArrowLeftRight className="h-3 w-3 text-emerald-400" />
                    <span>Switch</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {/* --------------------------------------------------------------------- */}
      {/* 7-DAY SCHEDULE CARDS (Monday to Sunday, All Closed by Default)        */}
      {/* --------------------------------------------------------------------- */}
      <div className="space-y-2.5">
        {schedule?.days?.map(day => {
          const isExpanded = !!expandedDays[day.id];
          const exerciseCount = day.exercises?.length || 0;
          const dayTitle = DAY_NAMES[day.dayOfWeek];
          const isDoingToday = schedule.isActive && effectiveTodayDay?.id === day.id;
          const isScheduledDay = schedule.isActive && scheduledTodayDay?.id === day.id;
          const isSwitchedTarget = isDoingToday && isTodaySwitched;
          const isSwitchedOrigin = isScheduledDay && isTodaySwitched;

          return (
            <div
              key={day.id}
              id={`day-card-${day.id}`}
              className={`rounded-2xl border transition-all duration-150 overflow-hidden ${
                isSwitchedTarget
                  ? 'bg-sky-950/15 border-sky-800/80'
                  : isDoingToday
                    ? 'bg-emerald-950/15 border-emerald-800/80'
                    : isSwitchedOrigin
                      ? 'bg-zinc-900/70 border-dashed border-zinc-700/90'
                      : 'bg-zinc-900 border-zinc-800/90 hover:border-zinc-700'
              }`}
            >
              {/* Day Header - Click to toggle expansion */}
              <div
                onClick={() => toggleDayExpansion(day.id)}
                className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Day Badge / Indicator */}
                  <div
                    className={`flex h-9 w-9 sm:h-10 sm:w-10 flex-col items-center justify-center rounded-xl border text-center shrink-0 font-medium ${
                      isSwitchedTarget
                        ? 'bg-sky-950/80 border-sky-700/80 text-sky-300'
                        : isDoingToday
                          ? 'bg-emerald-950/80 border-emerald-700/80 text-emerald-300'
                          : isSwitchedOrigin
                            ? 'bg-zinc-950 border-dashed border-zinc-700 text-zinc-500'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <span className="text-[11px] font-mono uppercase tracking-tight">
                      {dayTitle.slice(0, 3)}
                    </span>
                  </div>

                  {/* Deliverable Format: Day -> Routine Title -> Exercise count */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          isSwitchedTarget
                            ? 'text-sky-300'
                            : isDoingToday
                              ? 'text-emerald-300'
                              : 'text-zinc-400'
                        }`}
                      >
                        {dayTitle}
                      </span>
                      {isSwitchedTarget && (
                        <span
                          title="Switched for today"
                          className="inline-flex items-center text-sky-400 shrink-0"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                        </span>
                      )}
                      {isDoingToday && !isTodaySwitched && (
                        <span
                          title="Today's workout"
                          className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                        />
                      )}
                      {day.isRestDay ? (
                        <Badge
                          variant="outline"
                          className="border-zinc-800 bg-zinc-950 text-zinc-500 text-[9px] font-normal px-1.5 py-0"
                        >
                          Rest Day
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-900/60 bg-emerald-950/40 text-emerald-400 text-[9px] font-normal px-1.5 py-0"
                        >
                          {exerciseCount} {exerciseCount === 1 ? 'exercise' : 'exercises'}
                        </Badge>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-semibold text-zinc-100 truncate mt-0.5">
                      {day.name}
                    </h3>
                  </div>
                </div>

                {/* Right side controls */}
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={e => e.stopPropagation()}
                >
                  {/* Configure Day Settings */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditDayModalDay(day)}
                    className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 h-8.5 w-8.5 p-0 rounded-xl touch-manipulation active:scale-95"
                    title="Configure routine settings"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>

                  {/* Expand/Collapse Chevron */}
                  <button
                    type="button"
                    onClick={() => toggleDayExpansion(day.id)}
                    className="h-8.5 w-8.5 flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 touch-manipulation active:scale-95 transition-colors"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Exercise List Body */}
              {isExpanded && (
                <div className="border-t border-zinc-800/80 bg-zinc-950/60 p-3 sm:p-4 space-y-3 animate-in fade-in duration-150">
                  {day.description && (
                    <p className="text-[11px] text-zinc-400 bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800/80">
                      {day.description}
                    </p>
                  )}

                  {/* Rest Day Message or Exercise Section */}
                  {day.isRestDay ? (
                    <div className="py-6 px-4 text-center rounded-xl bg-zinc-900/40 border border-zinc-800/60 space-y-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800/60 border border-zinc-700/60 mx-auto text-zinc-400">
                        <BedDouble className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-xs text-zinc-200">
                          Rest &amp; Recovery Day
                        </p>
                        <p className="text-[11px] text-zinc-500 max-w-sm mx-auto leading-relaxed">
                          Take time to recover, hydrate, and rest your muscles. You can adjust
                          routine settings via the gear icon above.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Exercise List Header & Actions */}
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10px] text-zinc-500 font-mono uppercase">
                          Exercises ({exerciseCount})
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAssignModalDay(day)}
                          className="border-zinc-800 bg-zinc-950 hover:bg-zinc-900 text-zinc-300 hover:text-emerald-300 text-xs h-8 px-3 rounded-xl gap-1 touch-manipulation active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Add Exercise</span>
                        </Button>
                      </div>

                      {/* Exercise List Content */}
                      {exerciseCount === 0 ? (
                        <div className="p-4 text-center rounded-xl bg-zinc-900/30 border border-zinc-800/60 text-zinc-500 text-xs space-y-1">
                          <Dumbbell className="h-5 w-5 mx-auto text-zinc-600 mb-1" />
                          <p className="font-medium text-zinc-400">
                            No exercises assigned yet for {day.name}
                          </p>
                          <p className="text-[10px]">
                            Click &quot;Add Exercise&quot; above to assign movements from your
                            library.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {day.exercises?.map((item, idx) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 transition-colors gap-2"
                            >
                              {/* Left: Reorder index and Exercise info */}
                              <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-1">
                                <span className="flex h-5 w-5 items-center justify-center rounded bg-zinc-950 border border-zinc-800 text-zinc-400 font-mono text-[10px] shrink-0">
                                  {idx + 1}
                                </span>

                                <div className="min-w-0 flex-1">
                                  <p className="font-semibold text-xs text-zinc-100 truncate">
                                    {item.exercise?.name || 'Catalog Exercise'}
                                  </p>
                                  <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                                    {item.exercise?.category && (
                                      <span className="uppercase tracking-wider font-mono text-[9px] text-zinc-400 font-medium shrink-0">
                                        {item.exercise.category}
                                      </span>
                                    )}
                                    {item.exercise?.category && item.note && (
                                      <span className="text-zinc-600">•</span>
                                    )}
                                    {item.note && (
                                      <span className="text-emerald-400 truncate">
                                        Cue: {item.note}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Right: Target metrics and action buttons */}
                              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                <span className="text-[11px] font-mono text-emerald-400 font-medium bg-emerald-950/60 border border-emerald-900/80 px-2 py-0.5 rounded-md">
                                  {item.exercise?.trackingType === 'TIME'
                                    ? `${item.targetSets || 3} sets × ${formatDuration(
                                        item.targetDurationSeconds ??
                                          item.exercise?.defaultDurationSeconds ??
                                          60,
                                      )}`
                                    : `${item.targetSets || 3} sets × ${item.targetRepsMin || 8}-${
                                        item.targetRepsMax || 12
                                      }`}
                                </span>

                                {/* Move Up/Down Controls */}
                                <div className="hidden sm:flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveExercise(day, idx, 'up')}
                                    className="h-7 w-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-200 disabled:opacity-20 transition-colors touch-manipulation active:scale-95"
                                    title="Move up"
                                  >
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === exerciseCount - 1}
                                    onClick={() => handleMoveExercise(day, idx, 'down')}
                                    className="h-7 w-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-200 disabled:opacity-20 transition-colors touch-manipulation active:scale-95"
                                    title="Move down"
                                  >
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                {/* Edit item modal */}
                                <EditButton
                                  onClick={() =>
                                    setEditAssignedModalItem({
                                      item,
                                      dayName: day.name,
                                    })
                                  }
                                  title="Edit target sets & reps"
                                />

                                {/* Remove item */}
                                <DeleteButton
                                  onClick={() => {
                                    setIsDeletingAssigned(false);
                                    setDeleteAssignedConfirm({
                                      id: item.id,
                                      name: item.exercise?.name || 'Exercise',
                                      dayName: day.name,
                                    });
                                  }}
                                  title="Remove from workout day"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* MODALS & DIALOGS                                                      */}
      {/* --------------------------------------------------------------------- */}
      {/* Assign Exercise Modal */}
      {assignModalDay && (
        <AssignExerciseModal
          isOpen={!!assignModalDay}
          dayName={assignModalDay.name}
          dayOfWeek={assignModalDay.dayOfWeek}
          onClose={() => setAssignModalDay(null)}
          onAssign={handleAssignExercises}
        />
      )}

      {/* Edit Assigned Exercise Modal */}
      {editAssignedModalItem && (
        <EditAssignedExerciseModal
          isOpen={!!editAssignedModalItem}
          assignedExercise={editAssignedModalItem.item}
          dayName={editAssignedModalItem.dayName}
          onClose={() => setEditAssignedModalItem(null)}
          onSave={handleSaveAssignedExercise}
        />
      )}

      {/* Edit Day Modal */}
      {editDayModalDay && (
        <EditDayModal
          isOpen={!!editDayModalDay}
          day={editDayModalDay}
          dayName={DAY_NAMES[editDayModalDay.dayOfWeek]}
          onClose={() => setEditDayModalDay(null)}
          onSave={handleSaveDay}
        />
      )}

      {/* Switch Today's Workout Modal */}
      {schedule?.isActive && (
        <SwitchWorkoutModal
          isOpen={switchTodayModalOpen}
          onClose={() => setSwitchTodayModalOpen(false)}
          availableWorkouts={availableWorkoutsInSchedule}
          scheduledDayId={scheduledTodayDay?.id || null}
          currentDayId={effectiveTodayDay?.id || null}
          scheduleName={schedule.name}
          onSelect={handleSelectTodayWorkout}
        />
      )}

      {/* Create / Edit Schedule Group Modal */}
      <ScheduleGroupModal
        isOpen={groupModalOpen}
        editingSchedule={editingGroup}
        existingSchedules={schedules}
        onClose={() => {
          setGroupModalOpen(false);
          setEditingGroup(null);
        }}
        onCreate={handleCreateGroup}
        onUpdate={handleUpdateGroup}
      />

      {/* Confirm Delete Schedule Group Dialog */}
      <ConfirmDialog
        isOpen={!!deleteGroupConfirm}
        title="Delete Workout Schedule Group?"
        variant="danger"
        confirmLabel="Delete Group"
        isLoading={isDeletingGroup}
        onConfirm={handleConfirmDeleteGroup}
        onClose={() => {
          setDeleteGroupConfirm(null);
          setIsDeletingGroup(false);
        }}
        description={
          <div>
            Are you sure you want to delete{' '}
            <strong className="text-zinc-100 font-semibold">{deleteGroupConfirm?.name}</strong>?
            {deleteGroupConfirm?.isActive && (
              <span className="block mt-1.5 text-zinc-400">
                Another schedule group will automatically become active on your Dashboard.
              </span>
            )}
          </div>
        }
      />

      {/* Confirm Delete Assigned Exercise Dialog */}
      <ConfirmDialog
        isOpen={!!deleteAssignedConfirm}
        title="Remove Exercise from Day?"
        variant="danger"
        confirmLabel="Remove"
        isLoading={isDeletingAssigned}
        onConfirm={handleConfirmDeleteAssigned}
        onClose={() => {
          setDeleteAssignedConfirm(null);
          setIsDeletingAssigned(false);
        }}
        description={
          <div>
            Are you sure you want to remove{' '}
            <strong className="text-zinc-100 font-semibold">{deleteAssignedConfirm?.name}</strong>{' '}
            from <strong className="text-emerald-400">{deleteAssignedConfirm?.dayName}</strong>?
            This will not delete the exercise from the master library.
          </div>
        }
      />
      {/* Floating Action Button (FAB) at Bottom Right - New Schedule Group */}
      <FloatingActionButton
        onClick={() => {
          setEditingGroup(null);
          setGroupModalOpen(true);
        }}
        label="New Schedule Group"
      />
    </main>
  );
}
