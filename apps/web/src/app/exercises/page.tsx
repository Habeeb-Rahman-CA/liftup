'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { exercisesApi } from '@/lib/api-client';
import { ExerciseDialog } from '@/components/exercises/exercise-dialog';
import {
  Button,
  Badge,
  ConfirmDialog,
  FloatingActionButton,
  SearchInput,
  SortButton,
  FilterChips,
  EditButton,
  DeleteButton,
  EmptyState,
} from '@/components/ui';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  FileText,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { ExerciseHistoryInline } from '@/components/exercises/exercise-history-inline';
import { useDebounce } from '@/hooks/use-debounce';
import { formatDuration } from '@/lib/constants';
import type { ExerciseDto, CreateExercisePayload, UpdateExercisePayload } from '@liftup/types';

export default function ExercisesPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [exercises, setExercises] = useState<ExerciseDto[]>([]);
  const [exerciseCategories, setExerciseCategories] = useState<
    { category: string; count: number; activeCount: number }[]
  >([]);
  const [selectedExCategory, setSelectedExCategory] = useState('ALL');
  const [exSearchQuery, setExSearchQuery] = useState('');
  const debouncedExSearchQuery = useDebounce(exSearchQuery, 300);
  const [exSortBy, setExSortBy] = useState<'name' | 'category' | 'orderIndex'>('orderIndex');
  const [expandedExId, setExpandedExId] = useState<string | null>(null);
  const [loadingExercises, setLoadingExercises] = useState(true);

  // Modals
  const [exerciseDialogOpen, setExerciseDialogOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<ExerciseDto | null>(null);
  const [deleteExerciseTarget, setDeleteExerciseTarget] = useState<ExerciseDto | null>(null);
  const [isDeletingExercise, setIsDeletingExercise] = useState(false);

  // Toast
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadExerciseData = useCallback(async () => {
    try {
      setLoadingExercises(true);
      const [exData, catData] = await Promise.all([
        exercisesApi.getAll({
          category: selectedExCategory === 'ALL' ? undefined : selectedExCategory,
          search: debouncedExSearchQuery.trim() || undefined,
          sortBy: exSortBy,
          sortOrder: 'asc',
        }),
        exercisesApi.getCategories(),
      ]);
      setExercises(exData);
      setExerciseCategories(catData);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoadingExercises(false);
    }
  }, [selectedExCategory, debouncedExSearchQuery, exSortBy]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      exercisesApi.getAll({
        category: selectedExCategory === 'ALL' ? undefined : selectedExCategory,
        search: debouncedExSearchQuery.trim() || undefined,
        sortBy: exSortBy,
        sortOrder: 'asc',
      }),
      exercisesApi.getCategories(),
    ])
      .then(([exData, catData]) => {
        if (!cancelled) {
          setExercises(exData);
          setExerciseCategories(catData);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'Failed to load exercises', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingExercises(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, selectedExCategory, debouncedExSearchQuery, exSortBy]);

  const handleCreateOrUpdateExercise = async (
    data: CreateExercisePayload | UpdateExercisePayload,
  ) => {
    if (editingExercise) {
      await exercisesApi.update(editingExercise.id, data as UpdateExercisePayload);
      showToast(`Exercise "${data.name || editingExercise.name}" updated.`);
    } else {
      await exercisesApi.create(data as CreateExercisePayload);
      showToast(`Exercise "${data.name}" added.`);
    }
    setEditingExercise(null);
    await loadExerciseData();
  };

  const executeDeleteExercise = async () => {
    if (!deleteExerciseTarget) return;
    try {
      setIsDeletingExercise(true);
      const res = await exercisesApi.delete(deleteExerciseTarget.id);
      showToast(res.message);
      setDeleteExerciseTarget(null);
      await loadExerciseData();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setIsDeletingExercise(false);
    }
  };

  const cycleExSort = () => {
    setExSortBy(prev => {
      if (prev === 'orderIndex') return 'name';
      if (prev === 'name') return 'category';
      return 'orderIndex';
    });
  };

  const totalExCount = exerciseCategories.reduce((acc, c) => acc + c.count, 0);

  if (authLoading || !user) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          <p className="text-xs text-zinc-500">Loading exercises...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="flex-1 p-3.5 sm:p-8 max-w-4xl mx-auto w-full space-y-4 sm:space-y-5 pb-32 sm:pb-20">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 p-3 rounded-xl border text-xs flex items-center gap-2.5 transition-all animate-in slide-in-from-top-3 ${
            notification.type === 'success'
              ? 'bg-zinc-900 border-emerald-800 text-emerald-300'
              : 'bg-zinc-900 border-red-900 text-red-400'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span className="flex-1">{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-zinc-500 hover:text-zinc-300 text-xs"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">Exercises</h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Browse and manage your exercises and muscle groups.
          </p>
        </div>
      </div>

      {/* Search, Sort & Category Filter Toolbar */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <SearchInput
            value={exSearchQuery}
            onChange={setExSearchQuery}
            placeholder="Search exercises..."
            inputMode="search"
            autoCorrect="off"
            autoCapitalize="none"
            enterKeyHint="search"
          />

          <SortButton
            onClick={cycleExSort}
            label={exSortBy === 'orderIndex' ? 'Default' : exSortBy === 'name' ? 'A-Z' : 'Category'}
            title="Click to cycle sort (Default -> Name -> Category)"
          />
        </div>

        <FilterChips
          value={selectedExCategory}
          onChange={setSelectedExCategory}
          options={[
            { value: 'ALL', label: 'All', count: totalExCount },
            ...exerciseCategories.map(cat => ({
              value: cat.category,
              label: cat.category,
              count: cat.count,
            })),
          ]}
        />
      </div>

      {/* Exercise List */}
      <div className="space-y-2">
        {loadingExercises ? (
          <div className="p-10 text-center space-y-3 bg-zinc-900/50 rounded-2xl border border-zinc-800/80">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-emerald-500" />
            <p className="text-xs text-zinc-400">Loading exercises...</p>
          </div>
        ) : exercises.length === 0 ? (
          <EmptyState
            icon={<SlidersHorizontal className="h-7 w-7" />}
            title="No exercises found"
            description={
              exSearchQuery || selectedExCategory !== 'ALL'
                ? 'Try clearing or modifying your filter criteria.'
                : 'Get started by creating your first exercise.'
            }
            action={
              exSearchQuery || selectedExCategory !== 'ALL' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setExSearchQuery('');
                    setSelectedExCategory('ALL');
                  }}
                  className="border-zinc-800 bg-zinc-900 text-zinc-300 text-xs h-8"
                >
                  Clear Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          exercises.map(exercise => {
            const isExpanded = expandedExId === exercise.id;

            return (
              <div
                key={exercise.id}
                className={`rounded-xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'bg-zinc-900 border-zinc-700'
                    : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                {/* Main Card Header Row */}
                <div
                  onClick={() =>
                    setExpandedExId(prev => (prev === exercise.id ? null : exercise.id))
                  }
                  className="flex items-center justify-between gap-3 p-3.5 sm:p-4 cursor-pointer select-none"
                >
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-zinc-100 truncate">
                        {exercise.name}
                      </h3>
                      <Badge className="bg-zinc-950 text-emerald-400 border-zinc-800 text-[10px] font-medium uppercase px-2 py-0">
                        {exercise.category}
                      </Badge>
                      {exercise.isCustom && (
                        <span
                          title="Custom exercise"
                          aria-label="Custom exercise"
                          className="inline-flex items-center text-emerald-400 shrink-0"
                        >
                          <User className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
                      <span className="font-mono text-[11px] text-zinc-300">
                        {exercise.trackingType === 'TIME'
                          ? `${exercise.defaultSets ?? 3} ${(exercise.defaultSets ?? 3) === 1 ? 'Set' : 'Sets'} × ${formatDuration(exercise.defaultDurationSeconds ?? 60)}`
                          : `${exercise.defaultSets ?? 3} Sets × ${exercise.defaultRepsMin ?? 8}-${exercise.defaultRepsMax ?? 12} Reps`}
                      </span>
                      {exercise.description && (
                        <>
                          <span className="text-zinc-600 hidden sm:inline">•</span>
                          <span className="text-[11px] text-zinc-500 truncate max-w-xs sm:max-w-md hidden sm:inline">
                            {exercise.description}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={e => e.stopPropagation()}
                  >
                    {(exercise.isCustom || user?.role === 'ADMIN') && (
                      <>
                        <EditButton
                          onClick={() => {
                            setEditingExercise(exercise);
                            setExerciseDialogOpen(true);
                          }}
                          title="Edit Exercise"
                        />

                        <DeleteButton
                          onClick={() => setDeleteExerciseTarget(exercise)}
                          title="Delete Exercise"
                        />
                      </>
                    )}

                    <div
                      onClick={() =>
                        setExpandedExId(prev => (prev === exercise.id ? null : exercise.id))
                      }
                      className="p-1 text-zinc-500 hover:text-zinc-300 transition-transform duration-200 cursor-pointer"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-emerald-400' : ''
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Expanded Drawer */}
                {isExpanded && (
                  <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-3 border-t border-zinc-800/80 bg-zinc-950/60 space-y-3 animate-in fade-in-50 duration-150">
                    {exercise.instructions ? (
                      <div className="space-y-1 p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
                        <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-semibold">
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span>Form Cues &amp; Execution Notes</span>
                        </div>
                        <p className="text-zinc-300 text-[11px] leading-relaxed pl-5">
                          {exercise.instructions}
                        </p>
                      </div>
                    ) : null}

                    {exercise.description && (
                      <div className="text-xs text-zinc-400 px-1">
                        <span className="text-zinc-500 font-medium">Equipment / Overview: </span>
                        <span>{exercise.description}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800/80">
                        <span className="text-[10px] text-zinc-500 block">Default Sets</span>
                        <span className="text-xs font-semibold text-zinc-200 font-mono">
                          {exercise.defaultSets ?? 3} Working Sets
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800/80">
                        <span className="text-[10px] text-zinc-500 block">
                          {exercise.trackingType === 'TIME' ? 'Default Time' : 'Target Rep Range'}
                        </span>
                        <span className="text-xs font-semibold text-zinc-200 font-mono">
                          {exercise.trackingType === 'TIME'
                            ? formatDuration(exercise.defaultDurationSeconds ?? 60)
                            : `${exercise.defaultRepsMin ?? 8} – ${exercise.defaultRepsMax ?? 12} Reps`}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800/80">
                        <span className="text-[10px] text-zinc-500 block">Primary Target</span>
                        <span className="text-xs font-semibold text-emerald-400 uppercase">
                          {exercise.category}
                        </span>
                      </div>
                    </div>

                    <ExerciseHistoryInline exerciseId={exercise.id} />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Exercise Create / Edit Dialog */}
      <ExerciseDialog
        isOpen={exerciseDialogOpen}
        onClose={() => {
          setExerciseDialogOpen(false);
          setEditingExercise(null);
        }}
        onSave={handleCreateOrUpdateExercise}
        exerciseToEdit={editingExercise}
        existingCategories={exerciseCategories.map(c => c.category)}
      />

      {/* Delete Exercise Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteExerciseTarget}
        title="Delete Exercise"
        description={
          deleteExerciseTarget ? (
            <div className="space-y-2">
              <p>
                Are you sure you want to delete{' '}
                <strong className="text-zinc-100 font-semibold">
                  &quot;{deleteExerciseTarget.name}&quot;
                </strong>{' '}
                ({deleteExerciseTarget.category})?
              </p>
              <p className="text-[11px] text-zinc-400">
                If linked to historical workout logs, it will be safely deactivated to preserve
                data.
              </p>
            </div>
          ) : null
        }
        confirmLabel="Delete Exercise"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isDeletingExercise}
        onConfirm={executeDeleteExercise}
        onClose={() => {
          if (!isDeletingExercise) setDeleteExerciseTarget(null);
        }}
      />

      {/* Floating Action Button (FAB) */}
      <FloatingActionButton
        onClick={() => {
          setEditingExercise(null);
          setExerciseDialogOpen(true);
        }}
        label="Add Exercise"
      />
    </main>
  );
}
