'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Loader2, Check, Dumbbell, Layers, FileText } from 'lucide-react';
import type { WorkoutDayExerciseDto, UpdateAssignedExercisePayload } from '@liftup/types';

interface EditAssignedExerciseModalProps {
  isOpen: boolean;
  assignedExercise: WorkoutDayExerciseDto | null;
  dayName: string;
  onClose: () => void;
  onSave: (assignedId: string, payload: UpdateAssignedExercisePayload) => Promise<void>;
}

export function EditAssignedExerciseModal({
  isOpen,
  assignedExercise,
  dayName,
  onClose,
  onSave,
}: EditAssignedExerciseModalProps) {
  const isTimeBased = assignedExercise?.exercise?.trackingType === 'TIME';

  const [targetSets, setTargetSets] = useState<number>(3);
  const [targetRepsMin, setTargetRepsMin] = useState<number>(8);
  const [targetRepsMax, setTargetRepsMax] = useState<number>(12);
  const [durationMinutes, setDurationMinutes] = useState<number>(1);
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize values
  useEffect(() => {
    if (assignedExercise) {
      setTargetSets(assignedExercise.targetSets || 3);
      setTargetRepsMin(assignedExercise.targetRepsMin || 8);
      setTargetRepsMax(assignedExercise.targetRepsMax || 12);
      const totalSec =
        assignedExercise.targetDurationSeconds ??
        assignedExercise.exercise?.defaultDurationSeconds ??
        60;
      setDurationMinutes(Math.floor(totalSec / 60));
      setDurationSeconds(totalSec % 60);
      setNote(assignedExercise.note || '');
      setError(null);
    }
  }, [assignedExercise]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignedExercise) return;

    const totalSec =
      Math.max(0, Number(durationMinutes) || 0) * 60 + Math.max(0, Number(durationSeconds) || 0);
    if (isTimeBased && totalSec < 1) {
      setError('Target duration must be at least 1 second');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSave(assignedExercise.id, {
        targetSets: Number(targetSets) || 3,
        targetRepsMin: Number(targetRepsMin) || 8,
        targetRepsMax: Number(targetRepsMax) || 12,
        targetDurationSeconds: isTimeBased ? totalSec : null,
        note: note.trim() || null,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update assigned exercise');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !assignedExercise) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={submitting}
      title="Edit Target Parameters"
      subtitle={`${assignedExercise.exercise?.name || 'Exercise'} • ${dayName}`}
      icon={<Dumbbell className="h-4 w-4" />}
    >
      {/* Content */}
      <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto">
        <ErrorBanner message={error} />

        {/* Exercise Info Card */}
        <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 flex items-center justify-between">
          <div>
            <p className="font-semibold text-zinc-100 text-xs">{assignedExercise.exercise?.name}</p>
            <p className="text-[10px] text-zinc-500">
              {assignedExercise.exercise?.description || 'Catalog movement'}
            </p>
          </div>
          {assignedExercise.exercise?.category && (
            <Badge className="bg-emerald-950 text-emerald-300 border-emerald-800 text-[10px] font-normal">
              {assignedExercise.exercise.category}
            </Badge>
          )}
        </div>

        {/* Sets and Reps / Time */}
        <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
            <Layers className="h-3.5 w-3.5" />
            <span>{isTimeBased ? 'Target Sets & Duration' : 'Target Sets & Reps'}</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Target Sets</label>
              <Input
                type="number"
                min="1"
                max="20"
                value={targetSets}
                onChange={e => setTargetSets(Math.max(1, parseInt(e.target.value) || 1))}
                className="bg-zinc-950 border-zinc-800 text-zinc-100 text-xs h-8 rounded-lg text-center focus:border-emerald-600"
              />
            </div>
            {isTimeBased ? (
              <>
                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Minutes</label>
                  <Input
                    type="number"
                    min="0"
                    max="1440"
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(Math.max(0, parseInt(e.target.value) || 0))}
                    className="bg-zinc-950 border-zinc-800 text-zinc-100 text-xs h-8 rounded-lg text-center focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Seconds</label>
                  <Input
                    type="number"
                    min="0"
                    max="59"
                    value={durationSeconds}
                    onChange={e =>
                      setDurationSeconds(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))
                    }
                    className="bg-zinc-950 border-zinc-800 text-zinc-100 text-xs h-8 rounded-lg text-center focus:border-emerald-600"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Min Reps</label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={targetRepsMin}
                    onChange={e => setTargetRepsMin(Math.max(1, parseInt(e.target.value) || 1))}
                    className="bg-zinc-950 border-zinc-800 text-zinc-100 text-xs h-8 rounded-lg text-center focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Max Reps</label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={targetRepsMax}
                    onChange={e => setTargetRepsMax(Math.max(1, parseInt(e.target.value) || 1))}
                    className="bg-zinc-950 border-zinc-800 text-zinc-100 text-xs h-8 rounded-lg text-center focus:border-emerald-600"
                  />
                </div>
              </>
            )}
          </div>

          <div>
            <label className="text-[10px] text-zinc-400 block mb-1 flex items-center gap-1">
              <FileText className="h-3 w-3 text-zinc-500" />
              Target Notes / Coaching Cue (optional)
            </label>
            <Input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="e.g. Focus on chest stretch, slow tempo"
              className="bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs h-8 rounded-lg focus:border-emerald-600"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="ghost"
            disabled={submitting}
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3.5 rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-4 rounded-xl font-medium gap-1.5"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
