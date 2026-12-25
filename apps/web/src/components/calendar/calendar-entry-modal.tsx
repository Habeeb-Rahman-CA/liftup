'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  Button,
  Input,
  Label,
  Textarea,
  FilterChips,
  Checkbox,
  SearchInput,
  ErrorBanner,
  DeleteButton,
} from '@/components/ui';
import { DAY_NAMES, formatDuration } from '@/lib/constants';
import { CalendarDays, Check, Loader2, Plus, Dumbbell } from 'lucide-react';
import type {
  CalendarDayEntryDto,
  CalendarDayStatus,
  CalendarExerciseEntryPayload,
  UpsertCalendarEntryPayload,
  WorkoutScheduleDto,
  ExerciseDto,
} from '@liftup/types';

interface CalendarEntryModalProps {
  isOpen: boolean;
  date: string; // "YYYY-MM-DD"
  dayEntry: CalendarDayEntryDto | null;
  schedules: WorkoutScheduleDto[];
  allExercises: ExerciseDto[];
  onClose: () => void;
  onSave: (date: string, payload: UpsertCalendarEntryPayload) => Promise<void>;
  onRequestDelete?: () => void;
}

interface EditableExerciseRow {
  exerciseId: string;
  name: string;
  category: string;
  trackingType: 'REPS' | 'TIME';
  completed: boolean;
  sets: number;
  reps: number | null;
  durationSeconds: number | null;
  weight: number | null;
}

const STATUS_OPTIONS: { value: CalendarDayStatus; label: string }[] = [
  { value: 'COMPLETED', label: 'Done' },
  { value: 'PARTIALLY_COMPLETED', label: 'Partial' },
  { value: 'SKIPPED', label: 'Skipped' },
  { value: 'REST', label: 'Rest' },
  { value: 'NOT_WORKED_OUT', label: 'Missed' },
];

const SKIP_REASON_PRESETS = ['Lack of sleep', 'Feeling unwell', 'Busy', 'Recovery', 'Other'];

export function CalendarEntryModal({
  isOpen,
  date,
  dayEntry,
  schedules,
  allExercises,
  onClose,
  onSave,
  onRequestDelete,
}: CalendarEntryModalProps) {
  const [status, setStatus] = useState<CalendarDayStatus>('COMPLETED');
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('');
  const [selectedWorkoutDayId, setSelectedWorkoutDayId] = useState<string>('');
  const [name, setName] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<string>('');
  const [skipReason, setSkipReason] = useState('');
  const [note, setNote] = useState('');
  const [exercises, setExercises] = useState<EditableExerciseRow[]>([]);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSchedule = useMemo(
    () => schedules.find(s => s.id === selectedScheduleId) || schedules[0] || null,
    [schedules, selectedScheduleId],
  );

  const selectableDays = useMemo(
    () => (selectedSchedule?.days || []).filter(d => !d.isRestDay),
    [selectedSchedule],
  );

  // Initialize modal state whenever opened
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setShowAddExercise(false);
    setExerciseSearch('');

    const existingSession = dayEntry?.session;
    const defaultSchedule =
      schedules.find(s =>
        s.days?.some(d => d.id === (existingSession?.workoutDayId || dayEntry?.scheduledDay?.id)),
      ) ||
      schedules.find(s => s.isActive) ||
      schedules[0] ||
      null;

    setSelectedScheduleId(defaultSchedule?.id || '');

    if (existingSession) {
      setStatus(dayEntry?.status || 'COMPLETED');
      setSelectedWorkoutDayId(existingSession.workoutDayId || '');
      setName(existingSession.name || '');
      setDurationMinutes(
        existingSession.durationMinutes ? String(existingSession.durationMinutes) : '',
      );
      setSkipReason(existingSession.skipReason || '');
      setNote(existingSession.note || '');

      const loggedRows: EditableExerciseRow[] = (existingSession.exerciseLogs || []).map(log => {
        const sets = log.setLogs || [];
        const completedSets = sets.filter(s => s.completed);
        const sampleSet = completedSets[0] || sets[0];
        return {
          exerciseId: log.exerciseId,
          name: log.exercise?.name || 'Exercise',
          category: log.exercise?.category || 'OTHER',
          trackingType: log.exercise?.trackingType === 'TIME' ? 'TIME' : 'REPS',
          completed: completedSets.length > 0,
          sets: sets.length || 3,
          reps: sampleSet?.reps ?? log.exercise?.defaultRepsMin ?? 10,
          durationSeconds: sampleSet?.durationSeconds ?? log.exercise?.defaultDurationSeconds ?? 60,
          weight: sampleSet?.weight ?? null,
        };
      });

      // Include any skipped planned exercises so they can be checked/unchecked easily
      const loggedIds = new Set(loggedRows.map(r => r.exerciseId));
      for (const skipped of dayEntry?.skippedExercises || []) {
        if (!loggedIds.has(skipped.exerciseId)) {
          loggedRows.push({
            exerciseId: skipped.exerciseId,
            name: skipped.name,
            category: skipped.category,
            trackingType: skipped.trackingType === 'TIME' ? 'TIME' : 'REPS',
            completed: false,
            sets: skipped.totalSets || 3,
            reps: 10,
            durationSeconds: 60,
            weight: null,
          });
        }
      }

      setExercises(loggedRows);
    } else {
      const scheduled = dayEntry?.scheduledDay;
      setStatus(scheduled?.isRestDay ? 'REST' : 'COMPLETED');
      setSelectedWorkoutDayId(scheduled && !scheduled.isRestDay ? scheduled.id : '');
      setName(scheduled ? scheduled.name : '');
      setDurationMinutes('45');
      setSkipReason('');
      setNote('');

      if (scheduled && !scheduled.isRestDay) {
        setExercises(
          scheduled.exercises.map(ex => ({
            exerciseId: ex.exerciseId,
            name: ex.name,
            category: ex.category,
            trackingType: ex.trackingType === 'TIME' ? 'TIME' : 'REPS',
            completed: true,
            sets: ex.targetSets ?? 3,
            reps: ex.targetRepsMin ?? 10,
            durationSeconds: ex.targetDurationSeconds ?? 60,
            weight: null,
          })),
        );
      } else {
        setExercises([]);
      }
    }
  }, [isOpen, dayEntry, schedules]);

  const handleSelectWorkoutDay = (dayId: string) => {
    setSelectedWorkoutDayId(dayId);
    const matchedDay = selectableDays.find(d => d.id === dayId);
    if (!matchedDay) return;

    setName(matchedDay.name);
    setExercises(
      (matchedDay.exercises || []).map(item => ({
        exerciseId: item.exerciseId,
        name: item.exercise?.name || 'Exercise',
        category: item.exercise?.category || 'OTHER',
        trackingType: item.exercise?.trackingType === 'TIME' ? 'TIME' : 'REPS',
        completed: true,
        sets: item.targetSets ?? 3,
        reps: item.targetRepsMin ?? 10,
        durationSeconds: item.targetDurationSeconds ?? item.exercise?.defaultDurationSeconds ?? 60,
        weight: null,
      })),
    );
  };

  const handleAddCatalogExercise = (ex: ExerciseDto) => {
    if (exercises.some(e => e.exerciseId === ex.id)) return;
    setExercises(prev => [
      ...prev,
      {
        exerciseId: ex.id,
        name: ex.name,
        category: ex.category,
        trackingType: ex.trackingType === 'TIME' ? 'TIME' : 'REPS',
        completed: true,
        sets: ex.defaultSets ?? 3,
        reps: ex.defaultRepsMin ?? 10,
        durationSeconds: ex.defaultDurationSeconds ?? 60,
        weight: null,
      },
    ]);
    setShowAddExercise(false);
    setExerciseSearch('');
  };

  const filteredCatalogExercises = useMemo(() => {
    const existingIds = new Set(exercises.map(e => e.exerciseId));
    const q = exerciseSearch.trim().toLowerCase();
    return allExercises
      .filter(ex => !existingIds.has(ex.id))
      .filter(
        ex => !q || ex.name.toLowerCase().includes(q) || ex.category.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [allExercises, exercises, exerciseSearch]);

  const isWorkoutStatus = status === 'COMPLETED' || status === 'PARTIALLY_COMPLETED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const exercisePayloads: CalendarExerciseEntryPayload[] | undefined = isWorkoutStatus
        ? exercises.map(row => ({
            exerciseId: row.exerciseId,
            completed: row.completed,
            sets: row.sets,
            reps: row.trackingType === 'REPS' ? row.reps : null,
            durationSeconds: row.trackingType === 'TIME' ? row.durationSeconds : null,
            weight: row.weight,
          }))
        : [];

      // Auto-resolve COMPLETED vs PARTIALLY_COMPLETED based on checked exercises
      let finalStatus = status;
      if (isWorkoutStatus && exercises.length > 0) {
        const completedCount = exercises.filter(ex => ex.completed).length;
        if (completedCount > 0 && completedCount < exercises.length) {
          finalStatus = 'PARTIALLY_COMPLETED';
        } else if (completedCount === exercises.length && status === 'PARTIALLY_COMPLETED') {
          finalStatus = 'COMPLETED';
        }
      }

      const keepsWorkoutContext = isWorkoutStatus || status === 'SKIPPED';

      await onSave(date, {
        status: finalStatus,
        workoutDayId: keepsWorkoutContext ? selectedWorkoutDayId || null : null,
        name: keepsWorkoutContext ? name.trim() || null : null,
        skipReason: status === 'SKIPPED' ? skipReason.trim() || 'Other' : null,
        note: note.trim() || null,
        durationMinutes:
          isWorkoutStatus && durationMinutes ? Number.parseInt(durationMinutes, 10) || null : null,
        exercises: exercisePayloads,
      });

      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save calendar entry');
    } finally {
      setSaving(false);
    }
  };

  const formattedDate = useMemo(() => {
    try {
      const [y, m, d] = date.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return date;
    }
  }, [date]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={saving}
      maxWidth="lg"
      title={dayEntry?.session ? 'Edit Workout Entry' : 'Log Workout Entry'}
      subtitle={formattedDate}
      icon={<CalendarDays className="h-4 w-4" />}
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto">
        <ErrorBanner message={error} onDismiss={() => setError(null)} />

        {dayEntry?.scheduledDay && (
          <div className="px-3 py-2 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-zinc-400">Scheduled</span>
            <span className="text-zinc-200 font-medium truncate">
              {dayEntry.scheduledDay.name}{' '}
              <span className="text-zinc-500 font-normal">
                · {dayEntry.scheduledDay.scheduleName}
              </span>
            </span>
          </div>
        )}

        {/* 1. Status Selector */}
        <div className="space-y-1.5">
          <Label className="text-[11px] font-medium text-zinc-400">Day Status</Label>
          <FilterChips value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        </div>

        {/* 2. Workout Group & Day Picker (Unrestricted by current schedule) */}
        {(isWorkoutStatus || status === 'SKIPPED') && schedules.length > 0 && (
          <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-3">
            {schedules.length > 1 && (
              <div className="space-y-1.5">
                <Label className="text-[11px] font-medium text-zinc-400">Workout Group</Label>
                <FilterChips
                  value={selectedSchedule?.id || ''}
                  onChange={id => {
                    setSelectedScheduleId(id);
                    setSelectedWorkoutDayId('');
                  }}
                  options={schedules.map(s => ({ value: s.id, label: s.name }))}
                />
              </div>
            )}

            {selectableDays.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-[11px] font-medium text-zinc-400">
                  Load Routine from Day
                </Label>
                <FilterChips
                  value={selectedWorkoutDayId}
                  onChange={handleSelectWorkoutDay}
                  options={selectableDays.map(d => ({
                    value: d.id,
                    label: `${d.name} (${DAY_NAMES[d.dayOfWeek]?.slice(0, 3)})`,
                  }))}
                />
              </div>
            )}
          </div>
        )}

        {/* 3. Session Title & Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className={isWorkoutStatus ? 'sm:col-span-2 space-y-1' : 'sm:col-span-3 space-y-1'}>
            <Label htmlFor="cal-session-name" className="text-[11px] font-medium text-zinc-400">
              Session Title
            </Label>
            <Input
              id="cal-session-name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={
                status === 'REST'
                  ? 'e.g. Active Recovery / Rest Day'
                  : status === 'SKIPPED'
                    ? 'e.g. Chest & Triceps'
                    : 'e.g. Push Day, Legs, Cardio'
              }
              className="bg-zinc-900 border-zinc-800 text-zinc-100 text-xs h-9 rounded-xl"
            />
          </div>

          {isWorkoutStatus && (
            <div className="space-y-1">
              <Label htmlFor="cal-duration" className="text-[11px] font-medium text-zinc-400">
                Duration (min)
              </Label>
              <Input
                id="cal-duration"
                type="number"
                min="0"
                max="600"
                value={durationMinutes}
                onChange={e => setDurationMinutes(e.target.value)}
                placeholder="45"
                className="bg-zinc-900 border-zinc-800 text-zinc-100 text-xs h-9 rounded-xl font-mono"
              />
            </div>
          )}
        </div>

        {/* 4. Skip Reason (when Skipped) */}
        {status === 'SKIPPED' && (
          <div className="space-y-2">
            <Label className="text-[11px] font-medium text-zinc-400">Skip Reason</Label>
            <FilterChips
              value={skipReason}
              onChange={setSkipReason}
              options={SKIP_REASON_PRESETS.map(r => ({ value: r, label: r }))}
            />
            <Input
              value={skipReason}
              onChange={e => setSkipReason(e.target.value)}
              placeholder="Or type a custom reason..."
              className="bg-zinc-900 border-zinc-800 text-zinc-100 text-xs h-9 rounded-xl"
            />
          </div>
        )}

        {/* 5. Exercises Checklist (Completed vs Skipped) */}
        {isWorkoutStatus && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  Exercises ({exercises.filter(e => e.completed).length}/{exercises.length}{' '}
                  completed)
                </span>
              </Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowAddExercise(prev => !prev)}
                className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-emerald-300 text-[11px] h-7 px-2.5 rounded-lg gap-1"
              >
                <Plus className="h-3 w-3 text-emerald-400" />
                <span>Add Exercise</span>
              </Button>
            </div>

            {showAddExercise && (
              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                <SearchInput
                  value={exerciseSearch}
                  onChange={setExerciseSearch}
                  placeholder="Search exercise library to add..."
                />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {filteredCatalogExercises.length === 0 ? (
                    <p className="text-[11px] text-zinc-500 text-center py-2">
                      No matching exercises
                    </p>
                  ) : (
                    filteredCatalogExercises.map(ex => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleAddCatalogExercise(ex)}
                        className="w-full flex items-center justify-between p-2 rounded-lg bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-800/80 text-left transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-medium text-zinc-200 truncate">
                          {ex.name}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500 uppercase shrink-0 ml-2">
                          {ex.category}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {exercises.length === 0 ? (
              <p className="text-[11px] text-zinc-500 p-3 rounded-xl bg-zinc-900/50 border border-zinc-800/70 text-center">
                Select a workout day above or click &quot;Add Exercise&quot; to record exercises
                performed.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                {exercises.map((row, idx) => (
                  <div
                    key={row.exerciseId}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                      row.completed
                        ? 'bg-emerald-950/20 border-emerald-900/60'
                        : 'bg-zinc-900/60 border-zinc-800/80 opacity-75'
                    }`}
                  >
                    <Checkbox
                      checked={row.completed}
                      onChange={checked =>
                        setExercises(prev =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, completed: checked } : item,
                          ),
                        )
                      }
                      label={
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-medium truncate ${
                              row.completed ? 'text-zinc-100' : 'text-zinc-400 line-through'
                            }`}
                          >
                            {row.name}
                          </p>
                          <p className="text-[10px] text-zinc-500 font-mono">
                            {row.sets} sets ×{' '}
                            {row.trackingType === 'TIME'
                              ? formatDuration(row.durationSeconds)
                              : `${row.reps ?? 10} reps`}
                          </p>
                        </div>
                      }
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Input
                        type="number"
                        min="1"
                        max="20"
                        value={row.sets}
                        onChange={e => {
                          const val = Math.max(1, Number.parseInt(e.target.value, 10) || 1);
                          setExercises(prev =>
                            prev.map((item, i) => (i === idx ? { ...item, sets: val } : item)),
                          );
                        }}
                        className="w-12 h-7 text-center text-[11px] font-mono bg-zinc-950 border-zinc-800 rounded-lg px-1"
                        title="Sets"
                      />
                      <DeleteButton
                        onClick={() => setExercises(prev => prev.filter((_, i) => i !== idx))}
                        title="Remove exercise from entry"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. Notes */}
        <div className="space-y-1">
          <Label htmlFor="cal-note" className="text-[11px] font-medium text-zinc-400">
            Notes (optional)
          </Label>
          <Textarea
            id="cal-note"
            rows={2}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="How did the session feel? Any PRs or recovery notes..."
            className="bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs rounded-xl resize-none"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
          <div>
            {dayEntry?.session && onRequestDelete && (
              <DeleteButton
                variant="outline"
                size="md"
                disabled={saving}
                onClick={onRequestDelete}
                title="Delete entry"
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={onClose}
              className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3.5 rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-4 rounded-xl font-medium gap-1.5"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Save Entry</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
