'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  X,
  Loader2,
  Check,
  Layers,
  Copy,
  FileText,
  Sparkles,
  CheckCircle2,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import type {
  WorkoutScheduleDto,
  CreateSchedulePayload,
  UpdateSchedulePayload,
} from '@liftup/types';

interface ScheduleGroupModalProps {
  isOpen: boolean;
  editingSchedule: WorkoutScheduleDto | null;
  existingSchedules: WorkoutScheduleDto[];
  onClose: () => void;
  onCreate: (payload: CreateSchedulePayload) => Promise<void>;
  onUpdate: (scheduleId: string, payload: UpdateSchedulePayload) => Promise<void>;
}

export function ScheduleGroupModal({
  isOpen,
  editingSchedule,
  existingSchedules,
  onClose,
  onCreate,
  onUpdate,
}: ScheduleGroupModalProps) {
  const isEditing = !!editingSchedule;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [cloneFromScheduleId, setCloneFromScheduleId] = useState<string>('');
  const [setAsActive, setSetAsActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingSchedule) {
      setName(editingSchedule.name);
      setDescription(editingSchedule.description || '');
      setCloneFromScheduleId('');
      setSetAsActive(false);
    } else {
      setName('');
      setDescription('');
      setCloneFromScheduleId('');
      setSetAsActive(false);
    }
    setError(null);
  }, [isOpen, editingSchedule]);

  // Scroll locking & Escape handling
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalOverscroll = document.body.style.overscrollBehavior;
    const originalHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.overscrollBehavior = originalOverscroll;
      document.documentElement.style.overflow = originalHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Group name cannot be empty');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      if (isEditing && editingSchedule) {
        await onUpdate(editingSchedule.id, {
          name: name.trim(),
          description: description.trim() || null,
        });
      } else {
        await onCreate({
          name: name.trim(),
          description: description.trim() || null,
          cloneFromScheduleId: cloneFromScheduleId || undefined,
          setAsActive,
        });
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save schedule group');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-safe bg-black/80 overscroll-none touch-none animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md modal-safe-bounds flex flex-col bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-150 touch-auto"
        role="dialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-zinc-100">
                {isEditing ? 'Edit Schedule Group' : 'New Schedule Group'}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {isEditing
                  ? 'Update group name or description'
                  : 'Create a separate 7-day split (e.g. Gym, Home)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 disabled:opacity-50 transition-colors"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-950/60 border border-red-900/80 text-red-300 text-xs">
              {error}
            </div>
          )}

          {/* Group Name */}
          <div>
            <label
              htmlFor="schedule-group-name"
              className="text-[11px] font-medium text-zinc-400 block mb-1"
            >
              Group Name
            </label>
            <Input
              id="schedule-group-name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Gym, Home Workout, Travel"
              maxLength={80}
              required
              autoFocus
              className="bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs h-9 rounded-xl focus:border-emerald-600"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="schedule-group-description"
              className="text-[11px] font-medium text-zinc-400 mb-1 flex items-center gap-1"
            >
              <FileText className="h-3.5 w-3.5 text-zinc-500" />
              Description (optional)
            </label>
            <textarea
              id="schedule-group-description"
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              maxLength={250}
              placeholder="e.g. Dumbbells & bodyweight exercises for home sessions"
              className="w-full bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs p-2.5 rounded-xl focus:outline-none focus:border-emerald-600 resize-none"
            />
          </div>

          {/* Starting Template Selector (Custom themed option cards — no native select) */}
          {!isEditing && existingSchedules.length > 0 && (
            <div className="space-y-2">
              <label className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                <Copy className="h-3.5 w-3.5 text-zinc-500" />
                <span>Starting Template</span>
              </label>

              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                {/* Blank 7-day option */}
                <button
                  type="button"
                  onClick={() => setCloneFromScheduleId('')}
                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-colors select-none touch-manipulation active:scale-[0.99] ${
                    cloneFromScheduleId === ''
                      ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-100'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg border shrink-0 ${
                        cloneFromScheduleId === ''
                          ? 'bg-emerald-900 border-emerald-700 text-emerald-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-xs truncate">Start Blank</p>
                      <p className="text-[10px] text-zinc-400 truncate">
                        Clean 7-day Monday–Sunday template
                      </p>
                    </div>
                  </div>

                  <div
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      cloneFromScheduleId === ''
                        ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                        : 'border-zinc-700 bg-zinc-950'
                    }`}
                  >
                    {cloneFromScheduleId === '' && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </div>
                </button>

                {/* Copy from existing groups */}
                {existingSchedules.map(s => {
                  const isSelected = cloneFromScheduleId === s.id;
                  const totalEx =
                    s.days?.reduce((acc, d) => acc + (d.exercises?.length || 0), 0) || 0;
                  const workoutDays = s.days?.filter(d => !d.isRestDay).length || 0;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setCloneFromScheduleId(s.id)}
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-colors select-none touch-manipulation active:scale-[0.99] ${
                        isSelected
                          ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`p-1.5 rounded-lg border shrink-0 ${
                            isSelected
                              ? 'bg-emerald-900 border-emerald-700 text-emerald-300'
                              : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                          }`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-xs truncate">Copy from {s.name}</p>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {workoutDays} workout {workoutDays === 1 ? 'day' : 'days'} • {totalEx}{' '}
                            {totalEx === 1 ? 'exercise' : 'exercises'}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                            : 'border-zinc-700 bg-zinc-950'
                        }`}
                      >
                        {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Set Active Switch (Matches EditDayModal toggle pattern) */}
          {!isEditing && (
            <div
              onClick={() => setSetAsActive(prev => !prev)}
              role="switch"
              aria-checked={setAsActive}
              tabIndex={0}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSetAsActive(prev => !prev);
                }
              }}
              className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors select-none ${
                setAsActive
                  ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-100'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-1.5 rounded-lg border ${
                    setAsActive
                      ? 'bg-emerald-900 border-emerald-700 text-emerald-300'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-xs">Set as Active Group</p>
                  <p className="text-[10px] text-zinc-400">
                    Show this schedule on your Dashboard right away
                  </p>
                </div>
              </div>

              <div className="text-zinc-400 hover:text-zinc-200 pl-2 shrink-0">
                {setAsActive ? (
                  <ToggleRight className="h-7 w-7 text-emerald-400" />
                ) : (
                  <ToggleLeft className="h-7 w-7 text-zinc-500" />
                )}
              </div>
            </div>
          )}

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
              disabled={submitting || !name.trim()}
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
                  <span>{isEditing ? 'Save Changes' : 'Create Group'}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
