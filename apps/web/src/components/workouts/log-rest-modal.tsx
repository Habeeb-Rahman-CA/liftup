'use client';

import React, { useState } from 'react';
import { BedDouble, Loader2, HeartPulse } from 'lucide-react';
import { Button, Input, Modal, ErrorBanner } from '@/components/ui';

interface LogRestModalProps {
  isOpen: boolean;
  dayTitle?: string;
  workoutDayId?: string;
  onClose: () => void;
  onLogRest: (data: { note?: string; workoutDayId?: string }) => Promise<void>;
}

export function LogRestModal({
  isOpen,
  dayTitle = 'Rest Day',
  workoutDayId,
  onClose,
  onLogRest,
}: LogRestModalProps) {
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      await onLogRest({
        note: note.trim() || undefined,
        workoutDayId,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to log rest day');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSubmitting}
      title="Log Rest Day"
      subtitle={dayTitle}
      icon={<BedDouble className="h-4 w-4" />}
    >
      {/* Modal Body & Form */}
      <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
        <ErrorBanner message={error} />

        <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center gap-3">
          <HeartPulse className="h-5 w-5 text-purple-400 shrink-0" />
          <p className="text-xs text-zinc-400 leading-relaxed">
            Log a dedicated rest and recovery day to keep your training consistency and history
            complete.
          </p>
        </div>

        {/* Recovery Note Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-mono text-zinc-400">
            Recovery Activity / Note (Optional)
          </label>
          <Input
            type="text"
            placeholder="e.g. Light walk, mobility work, 8 hours sleep"
            value={note}
            onChange={e => setNote(e.target.value)}
            className="h-10 bg-zinc-950 border-zinc-800 text-xs text-zinc-100 rounded-xl placeholder:text-zinc-600"
          />
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-300 text-xs h-10 rounded-xl"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 bg-purple-600 hover:bg-purple-500 text-zinc-100 font-bold text-xs h-10 rounded-xl gap-1.5 shadow-md shadow-purple-950/40"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Logging...</span>
              </>
            ) : (
              <span>Log Rest Day</span>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
