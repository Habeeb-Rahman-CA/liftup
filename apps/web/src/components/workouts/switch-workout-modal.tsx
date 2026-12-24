'use client';

import React, { useState, useEffect } from 'react';
import { Modal, SelectOptionList, Button } from '@/components/ui';
import { DAY_NAMES } from '@/lib/constants';
import { ArrowLeftRight, Dumbbell, RotateCcw, Check } from 'lucide-react';
import type { WorkoutDayDto } from '@liftup/types';

interface SwitchWorkoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableWorkouts: WorkoutDayDto[];
  scheduledDayId: string | null;
  currentDayId: string | null;
  scheduleName?: string;
  onSelect: (workoutDayId: string | null) => void;
}

export function SwitchWorkoutModal({
  isOpen,
  onClose,
  availableWorkouts,
  scheduledDayId,
  currentDayId,
  scheduleName,
  onSelect,
}: SwitchWorkoutModalProps) {
  const [selectedId, setSelectedId] = useState<string>(currentDayId || scheduledDayId || '');

  useEffect(() => {
    if (isOpen) {
      setSelectedId(currentDayId || scheduledDayId || availableWorkouts[0]?.id || '');
    }
  }, [isOpen, currentDayId, scheduledDayId, availableWorkouts]);

  const isOverridden = Boolean(currentDayId && scheduledDayId && currentDayId !== scheduledDayId);

  const handleConfirm = () => {
    if (!selectedId) return;
    // Passing null resets back to the originally scheduled workout
    onSelect(selectedId === scheduledDayId ? null : selectedId);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Switch Today's Workout"
      subtitle={
        scheduleName
          ? `Pick any workout from ${scheduleName} without changing your weekly schedule`
          : 'Pick any workout for today without changing your weekly schedule'
      }
      icon={<ArrowLeftRight className="h-4 w-4" />}
    >
      <div className="p-4 space-y-4 overflow-y-auto">
        {availableWorkouts.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-6">
            No workout days configured in this schedule yet.
          </p>
        ) : (
          <SelectOptionList
            value={selectedId}
            onChange={setSelectedId}
            className="max-h-72 overflow-y-auto pr-0.5"
            options={availableWorkouts.map(day => {
              const exCount = day.exercises?.length || 0;
              const isScheduled = day.id === scheduledDayId;
              const dayLabel = DAY_NAMES[day.dayOfWeek]?.slice(0, 3) || '';
              return {
                value: day.id,
                title: day.name,
                subtitle: `${dayLabel}${isScheduled ? ' • Scheduled Today' : ''} • ${exCount} ${
                  exCount === 1 ? 'exercise' : 'exercises'
                }`,
                icon: <Dumbbell className="h-3.5 w-3.5" />,
              };
            })}
          />
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
          {isOverridden && scheduledDayId ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onSelect(null);
                onClose();
              }}
              className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3 rounded-xl gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Scheduled</span>
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3.5 rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!selectedId}
              onClick={handleConfirm}
              className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-4 rounded-xl font-medium gap-1.5"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Use for Today</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
