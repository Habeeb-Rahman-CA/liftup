'use client';

import React, { useState, useEffect } from 'react';
import { Button, Input, Modal, ErrorBanner, SelectOptionList, SwitchCard } from '@/components/ui';
import { Loader2, Check, Layers, Copy, FileText, Sparkles, CheckCircle2 } from 'lucide-react';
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
    } else {
      setName('');
      setDescription('');
    }
    setCloneFromScheduleId('');
    setSetAsActive(false);
    setError(null);
  }, [isOpen, editingSchedule]);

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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={submitting}
      title={isEditing ? 'Edit Schedule Group' : 'New Schedule Group'}
      subtitle={
        isEditing
          ? 'Update group name or description'
          : 'Create a separate 7-day split (e.g. Gym, Home)'
      }
      icon={<Layers className="h-4 w-4" />}
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto">
        <ErrorBanner message={error} />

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
            className="w-full bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs p-2.5 rounded-xl focus-visible:outline-none focus-visible:border-emerald-600 focus-visible:ring-2 focus-visible:ring-emerald-500/60 resize-none"
          />
        </div>

        {/* Starting Template Selector */}
        {!isEditing && existingSchedules.length > 0 && (
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
              <Copy className="h-3.5 w-3.5 text-zinc-500" />
              <span>Starting Template</span>
            </label>

            <SelectOptionList
              value={cloneFromScheduleId}
              onChange={setCloneFromScheduleId}
              className="max-h-44 overflow-y-auto pr-0.5"
              options={[
                {
                  value: '',
                  title: 'Start Blank',
                  subtitle: 'Clean 7-day Monday–Sunday template',
                  icon: <Sparkles className="h-3.5 w-3.5" />,
                },
                ...existingSchedules.map(s => {
                  const totalEx =
                    s.days?.reduce((acc, d) => acc + (d.exercises?.length || 0), 0) || 0;
                  const workoutDays = s.days?.filter(d => !d.isRestDay).length || 0;
                  return {
                    value: s.id,
                    title: `Copy from ${s.name}`,
                    subtitle: `${workoutDays} workout ${workoutDays === 1 ? 'day' : 'days'} • ${totalEx} ${totalEx === 1 ? 'exercise' : 'exercises'}`,
                    icon: <Copy className="h-3.5 w-3.5" />,
                  };
                }),
              ]}
            />
          </div>
        )}

        {/* Set Active Switch */}
        {!isEditing && (
          <SwitchCard
            checked={setAsActive}
            onChange={setSetAsActive}
            title="Set as Active Group"
            subtitle="Show this schedule on your Dashboard right away"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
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
    </Modal>
  );
}
