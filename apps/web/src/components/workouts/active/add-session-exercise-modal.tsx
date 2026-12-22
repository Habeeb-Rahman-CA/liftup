'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button, Badge, Modal, SearchInput, FilterChips, ErrorBanner } from '@/components/ui';
import { Plus, Loader2, Check, Dumbbell } from 'lucide-react';
import { exercisesApi } from '@/lib/api-client';
import type { ExerciseDto } from '@liftup/types';

interface AddSessionExerciseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddExercise: (exerciseId: string) => Promise<void>;
}

const DEFAULT_CATEGORIES = [
  'ALL',
  'CHEST',
  'BACK',
  'SHOULDERS',
  'LEGS',
  'ARMS',
  'CORE',
  'CARDIO',
  'OTHER',
] as const;

export function AddSessionExerciseModal({
  isOpen,
  onClose,
  onAddExercise,
}: AddSessionExerciseModalProps) {
  const [exercises, setExercises] = useState<ExerciseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [error, setError] = useState<string | null>(null);

  // Derive categories list dynamically
  const categoriesList = useMemo(() => {
    const list: string[] = [...DEFAULT_CATEGORIES];
    exercises.forEach(ex => {
      const cat = ex.category?.toUpperCase();
      if (cat && !list.includes(cat)) {
        list.push(cat);
      }
    });
    return list;
  }, [exercises]);

  // Load exercises on open
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoading(true);
    setError(null);
    setSearchTerm('');
    setSelectedCategory('ALL');

    exercisesApi
      .getAll({ isActive: true, sortBy: 'name', sortOrder: 'asc' })
      .then(data => {
        if (isMounted) {
          setExercises(data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (isMounted) {
          setError(err.message || 'Failed to load exercises');
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const filteredExercises = useMemo(() => {
    return exercises.filter(ex => {
      const matchesCategory =
        selectedCategory === 'ALL' || ex.category.toUpperCase() === selectedCategory.toUpperCase();
      const matchesSearch =
        ex.name.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        ex.category.toLowerCase().includes(searchTerm.toLowerCase().trim());
      return matchesCategory && matchesSearch;
    });
  }, [exercises, selectedCategory, searchTerm]);

  const handlePick = async (exerciseId: string) => {
    try {
      setSubmittingId(exerciseId);
      await onAddExercise(exerciseId);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to add exercise');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={!!submittingId}
      title="Add Exercise to Session"
      subtitle="Select an exercise to add to your current workout"
      icon={<Plus className="h-4 w-4" />}
    >
      {/* Search & Categories */}
      <div className="p-3 sm:p-4 space-y-2.5 border-b border-zinc-800/80 shrink-0">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Search exercises..."
        />

        <FilterChips
          value={selectedCategory}
          onChange={setSelectedCategory}
          options={categoriesList.map(cat => ({ value: cat, label: cat }))}
        />
      </div>

      {/* Exercises List */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1.5 min-h-[250px]">
        <ErrorBanner message={error} />

        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
          </div>
        ) : filteredExercises.length === 0 ? (
          <div className="p-6 text-center text-zinc-500 text-xs">
            No exercises found matching your search.
          </div>
        ) : (
          filteredExercises.map(ex => (
            <div
              key={ex.id}
              onClick={() => !submittingId && handlePick(ex.id)}
              className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 hover:border-emerald-700 hover:bg-zinc-900 cursor-pointer transition-colors group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-400 group-hover:text-emerald-400 shrink-0">
                  <Dumbbell className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-xs text-zinc-100 truncate group-hover:text-emerald-300">
                    {ex.name}
                  </p>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono">
                    {ex.category}
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                disabled={submittingId === ex.id}
                className="bg-zinc-800 hover:bg-emerald-900 text-zinc-300 hover:text-emerald-200 border border-zinc-700 text-[11px] h-7 px-2.5 rounded-lg"
              >
                {submittingId === ex.id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Plus className="h-3 w-3" />
                )}
              </Button>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
