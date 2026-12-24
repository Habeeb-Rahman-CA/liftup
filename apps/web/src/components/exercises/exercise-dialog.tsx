'use client';

import React, { useState, useEffect } from 'react';
import { Button, Input, Label, Modal, ErrorBanner, SegmentedTabs } from '@/components/ui';
import { Loader2, Dumbbell, Sparkles, Repeat, Timer } from 'lucide-react';
import type {
  ExerciseDto,
  ExerciseTrackingType,
  CreateExercisePayload,
  UpdateExercisePayload,
} from '@liftup/types';

interface ExerciseDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (_data: CreateExercisePayload | UpdateExercisePayload) => Promise<void>;
  exerciseToEdit?: ExerciseDto | null;
  existingCategories?: string[];
}

const DEFAULT_CATEGORIES = [
  'CHEST',
  'BACK',
  'SHOULDERS',
  'LEGS',
  'ARMS',
  'CORE',
  'CARDIO',
  'OTHER',
];

export function ExerciseDialog({
  isOpen,
  onClose,
  onSave,
  exerciseToEdit,
  existingCategories = [],
}: ExerciseDialogProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('CHEST');
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [defaultSets, setDefaultSets] = useState(3);
  const [trackingType, setTrackingType] = useState<ExerciseTrackingType>('REPS');
  const [defaultRepsMin, setDefaultRepsMin] = useState(8);
  const [defaultRepsMax, setDefaultRepsMax] = useState(12);
  const [durationMinutes, setDurationMinutes] = useState(1);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...existingCategories.map(c => c.toUpperCase())]),
  );

  useEffect(() => {
    if (exerciseToEdit) {
      setName(exerciseToEdit.name);
      if (allCategories.includes(exerciseToEdit.category.toUpperCase())) {
        setCategory(exerciseToEdit.category.toUpperCase());
        setCustomCategory('');
      } else {
        setCategory('CUSTOM');
        setCustomCategory(exerciseToEdit.category);
      }
      setDescription(exerciseToEdit.description || '');
      setInstructions(exerciseToEdit.instructions || '');
      setDefaultSets(exerciseToEdit.defaultSets ?? 3);
      setTrackingType(exerciseToEdit.trackingType ?? 'REPS');
      setDefaultRepsMin(exerciseToEdit.defaultRepsMin ?? 8);
      setDefaultRepsMax(exerciseToEdit.defaultRepsMax ?? 12);
      const totalSec = exerciseToEdit.defaultDurationSeconds ?? 60;
      setDurationMinutes(Math.floor(totalSec / 60));
      setDurationSeconds(totalSec % 60);
    } else {
      setName('');
      setCategory('CHEST');
      setCustomCategory('');
      setDescription('');
      setInstructions('');
      setDefaultSets(3);
      setTrackingType('REPS');
      setDefaultRepsMin(8);
      setDefaultRepsMax(12);
      setDurationMinutes(1);
      setDurationSeconds(0);
    }
    setError(null);
  }, [exerciseToEdit, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalName = name.trim();
    if (!finalName) {
      setError('Exercise name is required.');
      return;
    }

    const finalCategory = (category === 'CUSTOM' ? customCategory.trim() : category).toUpperCase();
    if (!finalCategory) {
      setError('Category is required.');
      return;
    }

    const totalDurationSeconds =
      Math.max(0, Number(durationMinutes) || 0) * 60 + Math.max(0, Number(durationSeconds) || 0);

    if (trackingType === 'TIME' && totalDurationSeconds < 1) {
      setError('Duration must be at least 1 second.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        name: finalName,
        category: finalCategory,
        description: description.trim() || undefined,
        instructions: instructions.trim() || undefined,
        defaultSets: Number(defaultSets) || 3,
        trackingType,
        defaultRepsMin: Number(defaultRepsMin) || 8,
        defaultRepsMax: Number(defaultRepsMax) || 12,
        defaultDurationSeconds: trackingType === 'TIME' ? totalDurationSeconds : null,
        ...(exerciseToEdit && { isActive: exerciseToEdit.isActive }),
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSubmitting}
      maxWidth="lg"
      title={exerciseToEdit ? 'Edit Exercise' : 'New Exercise'}
      subtitle={
        exerciseToEdit
          ? 'Update default parameters and details'
          : 'Add to your master exercise catalog'
      }
      icon={<Dumbbell className="h-4 w-4" />}
    >
      {/* Scrollable Form Body */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 overscroll-contain"
      >
        <ErrorBanner message={error} />

        {/* Name Field */}
        <div className="space-y-1.5">
          <Label htmlFor="ex-name" className="text-xs font-medium text-zinc-300">
            Exercise Name <span className="text-emerald-400">*</span>
          </Label>
          <Input
            id="ex-name"
            type="text"
            required
            placeholder="e.g. Incline Dumbbell Press"
            value={name}
            onChange={e => setName(e.target.value)}
            className="h-10 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-emerald-700 text-xs sm:text-sm"
          />
        </div>

        {/* Category Selector */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-zinc-300">
            Target Muscle Category <span className="text-emerald-400">*</span>
          </Label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            {allCategories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  category === cat
                    ? 'bg-emerald-950 border-emerald-700 text-emerald-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                {cat}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCategory('CUSTOM')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                category === 'CUSTOM'
                  ? 'bg-emerald-950 border-emerald-700 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              + Custom
            </button>
          </div>

          {category === 'CUSTOM' && (
            <Input
              type="text"
              placeholder="Enter custom category name (e.g. FOREARMS)"
              value={customCategory}
              onChange={e => setCustomCategory(e.target.value)}
              className="mt-2 h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 text-xs"
            />
          )}
        </div>

        {/* Defaults Grid: Sets, Reps Min, Reps Max */}
        {/* Tracking Mode: Reps vs Time */}
        <div className="space-y-1.5 pt-1">
          <Label className="text-[11px] font-medium text-zinc-400">Tracking Type</Label>
          <SegmentedTabs
            value={trackingType}
            onChange={setTrackingType}
            options={[
              {
                value: 'REPS',
                label: 'Reps',
                icon: <Repeat className="h-3.5 w-3.5 shrink-0" />,
              },
              {
                value: 'TIME',
                label: 'Time',
                icon: <Timer className="h-3.5 w-3.5 shrink-0" />,
              },
            ]}
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="space-y-1">
            <Label htmlFor="ex-sets" className="text-[11px] font-medium text-zinc-400">
              Default Sets
            </Label>
            <Input
              id="ex-sets"
              type="number"
              min="1"
              max="20"
              value={defaultSets}
              onChange={e => setDefaultSets(parseInt(e.target.value) || 1)}
              className="h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 text-center text-xs sm:text-sm"
            />
          </div>

          {trackingType === 'TIME' ? (
            <>
              <div className="space-y-1">
                <Label htmlFor="ex-dur-min" className="text-[11px] font-medium text-zinc-400">
                  Minutes
                </Label>
                <Input
                  id="ex-dur-min"
                  type="number"
                  min="0"
                  max="1440"
                  value={durationMinutes}
                  onChange={e => setDurationMinutes(Math.max(0, parseInt(e.target.value) || 0))}
                  className="h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 text-center text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="ex-dur-sec" className="text-[11px] font-medium text-zinc-400">
                  Seconds
                </Label>
                <Input
                  id="ex-dur-sec"
                  type="number"
                  min="0"
                  max="59"
                  value={durationSeconds}
                  onChange={e =>
                    setDurationSeconds(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))
                  }
                  className="h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 text-center text-xs sm:text-sm"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <Label htmlFor="ex-reps-min" className="text-[11px] font-medium text-zinc-400">
                  Reps (Min)
                </Label>
                <Input
                  id="ex-reps-min"
                  type="number"
                  min="1"
                  max="200"
                  value={defaultRepsMin}
                  onChange={e => setDefaultRepsMin(parseInt(e.target.value) || 1)}
                  className="h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 text-center text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="ex-reps-max" className="text-[11px] font-medium text-zinc-400">
                  Reps (Max)
                </Label>
                <Input
                  id="ex-reps-max"
                  type="number"
                  min="1"
                  max="200"
                  value={defaultRepsMax}
                  onChange={e => setDefaultRepsMax(parseInt(e.target.value) || 1)}
                  className="h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 text-center text-xs sm:text-sm"
                />
              </div>
            </>
          )}
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label htmlFor="ex-desc" className="text-xs font-medium text-zinc-300">
            Description / Equipment
          </Label>
          <Input
            id="ex-desc"
            type="text"
            placeholder="e.g. Free weight dumbbell incline bench"
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="h-9 rounded-xl bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 text-xs"
          />
        </div>

        {/* Instructions / Form Cues */}
        <div className="space-y-1.5">
          <Label htmlFor="ex-instructions" className="text-xs font-medium text-zinc-300">
            Form Cues & Execution Notes
          </Label>
          <textarea
            id="ex-instructions"
            rows={3}
            placeholder="e.g. Set bench to 30 degrees, retract scapula, press with full control..."
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 resize-none"
          />
        </div>

        {/* Modal Action Buttons */}
        <div className="p-3 sm:p-4 border-t border-zinc-800 bg-zinc-900/60 -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 mt-4 flex items-center justify-end gap-2.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3.5 rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-4 rounded-xl font-medium gap-1.5 transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{exerciseToEdit ? 'Save Changes' : 'Create Exercise'}</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
