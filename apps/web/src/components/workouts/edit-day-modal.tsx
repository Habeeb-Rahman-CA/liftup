'use client';

import React, { useState, useEffect } from 'react';
import { Button, Input, Modal, ErrorBanner, SwitchCard } from '@/components/ui';
import { Loader2, Check, Calendar, FileText, BedDouble, Dumbbell } from 'lucide-react';
import type { WorkoutDayDto, UpdateDayPayload } from '@liftup/types';

interface EditDayModalProps {
  isOpen: boolean;
  day: WorkoutDayDto | null;
  dayName: string;
  onClose: () => void;
  onSave: (dayId: string, payload: UpdateDayPayload) => Promise<void>;
}

export function EditDayModal({ isOpen, day, dayName, onClose, onSave }: EditDayModalProps) {
  const [name, setName] = useState('');
  const [isRestDay, setIsRestDay] = useState(false);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (day) {
      setName(day.name);
      setIsRestDay(day.isRestDay);
      setDescription(day.description || '');
      setError(null);
    }
  }, [day]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!day) return;
    if (!name.trim()) {
      setError('Workout day routine name cannot be empty');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSave(day.id, {
        name: name.trim(),
        isRestDay,
        description: description.trim() || null,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update workout day');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !day) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={submitting}
      title={`Configure ${dayName}`}
      subtitle="Customize routine focus or rest day settings"
      icon={<Calendar className="h-4 w-4" />}
    >
      {/* Form Body */}
      <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto">
        <ErrorBanner message={error} />

        {/* Rest Day Switch */}
        <SwitchCard
          checked={isRestDay}
          onChange={setIsRestDay}
          title={isRestDay ? 'Rest & Recovery Day' : 'Active Training Day'}
          subtitle={
            isRestDay
              ? 'Marked as a recovery day in schedule'
              : 'Target routine with scheduled exercises'
          }
          icon={isRestDay ? <BedDouble className="h-4 w-4" /> : <Dumbbell className="h-4 w-4" />}
        />

        {/* Routine Name */}
        <div>
          <label className="text-[11px] font-medium text-zinc-400 block mb-1">
            Routine Title / Muscle Focus
          </label>
          <Input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Chest & Triceps, Push, Legs"
            required
            className="bg-zinc-900 border-zinc-800 text-zinc-100 text-xs h-9 rounded-xl focus:border-emerald-600"
          />
        </div>

        {/* Description */}
        <div>
          <label className="text-[11px] font-medium text-zinc-400 block mb-1 flex items-center gap-1">
            <FileText className="h-3.5 w-3.5 text-zinc-500" />
            Routine Description & Strategy (optional)
          </label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={3}
            placeholder="e.g. Focus on progressive overload on bench press..."
            className="w-full bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs p-2.5 rounded-xl focus-visible:outline-none focus-visible:border-emerald-600 focus-visible:ring-2 focus-visible:ring-emerald-500/60 resize-none"
          />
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
                <span>Save Routine</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
