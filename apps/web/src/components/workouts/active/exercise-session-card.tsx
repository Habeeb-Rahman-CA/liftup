'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button, DeleteButton } from '@/components/ui';
import { sessionsApi } from '@/lib/api-client';
import { playChime } from '@/lib/audio-chime';
import type {
  ExerciseLogDto,
  SetLogDto,
  SetType,
  PreviousExercisePerformanceDto,
} from '@liftup/types';

interface ControlledSetInputProps {
  value: number | null | undefined;
  onCommit: (_val: number | null) => void;
  parseFn: (_raw: string) => number | null;
  inputMode: 'decimal' | 'numeric';
  step: string;
  min: string;
  placeholder: string;
  className: string;
}

function ControlledSetInput({
  value,
  onCommit,
  parseFn,
  inputMode,
  step,
  min,
  placeholder,
  className,
}: ControlledSetInputProps) {
  const [localVal, setLocalVal] = useState<string>(
    value !== null && value !== undefined ? String(value) : '',
  );
  const [prevPropValue, setPrevPropValue] = useState<number | null | undefined>(value);
  const debounceTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const localValRef = React.useRef(localVal);
  const committedValRef = React.useRef<number | null | undefined>(value);
  const onCommitRef = React.useRef(onCommit);
  const parseFnRef = React.useRef(parseFn);

  if (value !== prevPropValue) {
    setPrevPropValue(value);
    const formatted = value !== null && value !== undefined ? String(value) : '';
    setLocalVal(formatted);
  }

  useEffect(() => {
    onCommitRef.current = onCommit;
    parseFnRef.current = parseFn;
  }, [onCommit, parseFn]);

  useEffect(() => {
    localValRef.current = localVal;
  }, [localVal]);

  useEffect(() => {
    committedValRef.current = value;
  }, [value]);

  const flushPending = React.useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const parsed = parseFnRef.current(localValRef.current);
    if (parsed !== committedValRef.current) {
      committedValRef.current = parsed;
      onCommitRef.current(parsed);
    }
  }, []);

  // Flush uncommitted input immediately if user switches apps (OTP, calls), locks phone, or closes PWA
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };
    const handlePageHide = () => {
      flushPending();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      flushPending();
    };
  }, [flushPending]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setLocalVal(raw);
    localValRef.current = raw;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      flushPending();
    }, 200);
  };

  const handleBlur = () => {
    flushPending();
  };

  return (
    <input
      type="number"
      inputMode={inputMode}
      step={step}
      min={min}
      placeholder={placeholder}
      value={localVal}
      onFocus={e => e.target.select()}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
}

interface ExerciseSessionCardProps {
  log: ExerciseLogDto;
  index: number;
  onUpdateSet: (_setId: string, _payload: Partial<SetLogDto>) => Promise<void>;
  onAddSet: (_exerciseLogId: string, _type?: SetType) => Promise<void>;
  onDeleteSet: (_setId: string) => Promise<void>;
  onRemoveExercise: (_exerciseLogId: string) => Promise<void>;
  onSetCompleted?: () => void;
}

export function ExerciseSessionCard({
  log,
  index,
  onUpdateSet,
  onAddSet,
  onDeleteSet,
  onRemoveExercise,
  onSetCompleted,
}: ExerciseSessionCardProps) {
  const [prevPerformance, setPrevPerformance] = useState<PreviousExercisePerformanceDto | null>(
    null,
  );

  // Fetch previous performance for inline PREVIOUS column reference
  useEffect(() => {
    let active = true;
    const fetchPrev = async () => {
      try {
        const data = await sessionsApi.getPreviousPerformance(log.exerciseId);
        if (active) setPrevPerformance(data);
      } catch {
        // Ignore if offline or no previous history
      }
    };
    void fetchPrev();
    return () => {
      active = false;
    };
  }, [log.exerciseId]);

  const handleToggleComplete = async (set: SetLogDto) => {
    const nextCompleted = !set.completed;
    await onUpdateSet(set.id, { completed: nextCompleted });
    if (nextCompleted) {
      playChime();
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate([40]);
        } catch {
          // Ignore vibration error
        }
      }
      onSetCompleted?.();
    }
  };

  // Copy previous single set into this row on tap
  const handleAutofillSingleSet = async (set: SetLogDto, setIdx: number) => {
    if (!prevPerformance?.sets?.[setIdx]) return;
    const prev = prevPerformance.sets[setIdx];
    const updates: Partial<SetLogDto> = {};
    if (prev.weight !== null && prev.weight !== undefined) {
      updates.weight = prev.weight;
    }
    if (prev.reps !== null && prev.reps !== undefined) {
      updates.reps = prev.reps;
    }
    if (Object.keys(updates).length > 0) {
      await onUpdateSet(set.id, updates);
    }
  };

  const getPreviousForSet = (setIdx: number): { text: string; hasData: boolean } => {
    const prev = prevPerformance?.sets?.[setIdx];
    if (!prev) return { text: '-', hasData: false };
    if (
      prev.weight !== null &&
      prev.weight !== undefined &&
      prev.reps !== null &&
      prev.reps !== undefined
    ) {
      const weightLabel = prev.weight === 0 ? 'BW' : `${prev.weight}kg`;
      return { text: `${weightLabel} × ${prev.reps}`, hasData: true };
    }
    if (prev.reps !== null && prev.reps !== undefined) {
      return { text: `${prev.reps} reps`, hasData: true };
    }
    return { text: '-', hasData: false };
  };

  const isTimeBased = log.exercise?.trackingType === 'TIME';

  const orderedSets = useMemo(() => {
    if (!log.setLogs) return [];
    return [...log.setLogs].sort((a, b) => a.setNumber - b.setNumber);
  }, [log.setLogs]);

  const completedSetsCount = orderedSets.filter(s => s.completed).length;
  const totalSetsCount = orderedSets.length;
  const firstUncompletedId = orderedSets.find(s => !s.completed)?.id;

  return (
    <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-md overflow-hidden transition-colors">
      {/* Exercise Header */}
      <div className="p-3.5 sm:p-4 border-b border-zinc-800/80 bg-zinc-900/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 font-mono text-xs font-semibold shrink-0">
            {index + 1}
          </span>

          <div className="min-w-0">
            <h4 className="font-bold text-sm text-zinc-100 truncate">
              {log.exercise?.name || 'Exercise'}
            </h4>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-medium">
              {log.exercise?.category || 'Strength'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded-full border ${
              completedSetsCount === totalSetsCount && totalSetsCount > 0
                ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                : 'bg-zinc-800 text-zinc-400 border-zinc-700'
            }`}
          >
            {completedSetsCount}/{totalSetsCount}
          </span>

          <DeleteButton
            onClick={() => onRemoveExercise(log.id)}
            title="Remove exercise from workout"
          />
        </div>
      </div>

      {/* Sets Table */}
      <div className="p-3 sm:p-4 space-y-2">
        <div className="grid grid-cols-12 gap-2 text-[10px] font-mono uppercase text-zinc-500 font-semibold px-1.5 pb-0.5 items-center">
          <div className="col-span-2 text-center">SET</div>
          <div className="col-span-3 text-center">PREV</div>
          <div className="col-span-3 text-center">KG</div>
          <div className="col-span-3 text-center">{isTimeBased ? 'TIME (s)' : 'REPS'}</div>
          <div className="col-span-1 text-center">✓</div>
        </div>

        <div className="space-y-1.5">
          {orderedSets.map((set, setIdx) => {
            const isNextActive = set.id === firstUncompletedId;
            const previousInfo = getPreviousForSet(setIdx);

            return (
              <div
                key={set.id}
                className={`grid grid-cols-12 gap-2 items-center p-2 rounded-xl border transition-all ${
                  set.completed
                    ? 'bg-emerald-950/20 border-emerald-900/60'
                    : isNextActive
                      ? 'bg-zinc-900/95 border-emerald-500/60 ring-1 ring-emerald-500/30 shadow-sm'
                      : 'bg-zinc-950/80 border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                {/* Set Number */}
                <div className="col-span-2 flex items-center justify-center">
                  <span
                    className={`h-8 w-8 rounded-lg text-xs font-mono font-bold flex items-center justify-center border ${
                      isNextActive
                        ? 'bg-zinc-900 text-emerald-300 border-emerald-700'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                    }`}
                  >
                    {setIdx + 1}
                  </span>
                </div>

                {/* Previous Reference (Tap to autofill this row) */}
                <div className="col-span-3 flex justify-center">
                  {previousInfo.hasData ? (
                    <button
                      type="button"
                      onClick={() => handleAutofillSingleSet(set, setIdx)}
                      className="font-mono text-xs text-zinc-400 hover:text-emerald-300 hover:bg-zinc-900 px-1.5 py-1 rounded-lg transition-colors truncate max-w-full touch-manipulation active:scale-95 cursor-pointer"
                      title="Tap to copy into this set"
                    >
                      {previousInfo.text}
                    </button>
                  ) : (
                    <span className="font-mono text-xs text-zinc-600">-</span>
                  )}
                </div>

                {/* Weight Input (kg; 0 = Bodyweight) */}
                <div className="col-span-3 relative flex items-center">
                  {set.weight === 0 && (
                    <span
                      className="pointer-events-none absolute left-1.5 px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-950/90 text-emerald-300 border border-emerald-800/80 leading-none"
                      title="Bodyweight (0 kg)"
                    >
                      BW
                    </span>
                  )}
                  <ControlledSetInput
                    value={set.weight}
                    onCommit={val => onUpdateSet(set.id, { weight: val })}
                    parseFn={raw => (raw === '' ? null : parseFloat(raw))}
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    placeholder="BW"
                    className={`w-full h-9 text-center text-sm font-mono font-bold rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors touch-manipulation ${
                      set.weight === 0 ? 'pl-6' : ''
                    } ${
                      set.completed
                        ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                        : isNextActive
                          ? 'bg-zinc-900 border-emerald-600 text-zinc-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-100 focus-visible:border-emerald-600'
                    }`}
                  />
                </div>

                {/* Reps or Duration (Seconds) Input */}
                <div className="col-span-3 relative flex items-center">
                  {isTimeBased ? (
                    <ControlledSetInput
                      value={set.durationSeconds}
                      onCommit={val => onUpdateSet(set.id, { durationSeconds: val })}
                      parseFn={raw => (raw === '' ? null : parseInt(raw, 10))}
                      inputMode="numeric"
                      step="1"
                      min="0"
                      placeholder="60"
                      className={`w-full h-9 text-center text-sm font-mono font-bold rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors touch-manipulation ${
                        set.completed
                          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                          : isNextActive
                            ? 'bg-zinc-900 border-emerald-600 text-zinc-100'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-100 focus-visible:border-emerald-600'
                      }`}
                    />
                  ) : (
                    <ControlledSetInput
                      value={set.reps}
                      onCommit={val => onUpdateSet(set.id, { reps: val })}
                      parseFn={raw => (raw === '' ? null : parseInt(raw, 10))}
                      inputMode="numeric"
                      step="1"
                      min="0"
                      placeholder="0"
                      className={`w-full h-9 text-center text-sm font-mono font-bold rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors touch-manipulation ${
                        set.completed
                          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                          : isNextActive
                            ? 'bg-zinc-900 border-emerald-600 text-zinc-100'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-100 focus-visible:border-emerald-600'
                      }`}
                    />
                  )}
                </div>

                {/* Completion Checkmark */}
                <div className="col-span-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(set)}
                    aria-label={set.completed ? 'Mark set incomplete' : 'Mark set completed'}
                    className={`h-9 w-9 rounded-xl flex items-center justify-center transition-all touch-manipulation active:scale-90 cursor-pointer ${
                      set.completed
                        ? 'bg-emerald-900 text-emerald-100 border border-emerald-600 shadow-md shadow-emerald-950/60'
                        : isNextActive
                          ? 'bg-zinc-800 text-zinc-400 border border-emerald-600/70 hover:text-emerald-300 hover:border-emerald-500'
                          : 'bg-zinc-800 text-zinc-500 border border-zinc-700 hover:text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    <Check
                      className={`h-4.5 w-4.5 ${set.completed ? 'stroke-[2.5]' : 'stroke-[2]'}`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add / Remove Set Controls */}
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddSet(log.id, 'WORKING')}
            className="border-zinc-800 bg-zinc-950 hover:bg-zinc-900 text-zinc-300 hover:text-emerald-400 text-xs h-8 px-3 rounded-xl gap-1.5 touch-manipulation active:scale-95"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            <span>Add Set</span>
          </Button>

          {orderedSets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const lastSet = orderedSets[orderedSets.length - 1];
                onDeleteSet(lastSet.id);
              }}
              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-400 transition-colors p-1.5 touch-manipulation active:scale-95 cursor-pointer"
              title="Delete last set"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove set</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
