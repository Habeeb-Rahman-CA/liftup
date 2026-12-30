'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './auth-context';
import { sessionsApi } from '@/lib/api-client';
import { offlineDB } from '@/lib/offline-db';
import { syncEngine } from '@/lib/sync-engine';
import type { WorkoutSessionDto, StartWorkoutSessionPayload } from '@liftup/types';

const ACTIVE_SESSION_STORAGE_KEY = 'liftup_active_workout_v1';

interface StoredActiveSession {
  userId: string;
  session: WorkoutSessionDto;
  savedAt: number;
}

function readLocalActiveSession(userId: string): WorkoutSessionDto | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredActiveSession;
    if (parsed?.userId !== userId || !parsed?.session?.id) return null;
    return parsed.session;
  } catch {
    return null;
  }
}

function writeLocalActiveSession(userId: string, session: WorkoutSessionDto | null) {
  if (typeof window === 'undefined') return;
  try {
    if (session) {
      const payload: StoredActiveSession = {
        userId,
        session,
        savedAt: Date.now(),
      };
      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(payload));
    } else {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface ActiveWorkoutContextType {
  activeSession: WorkoutSessionDto | null;
  loading: boolean;
  elapsedSeconds: number;
  formattedTime: string;
  startWorkout: (_payload?: StartWorkoutSessionPayload) => Promise<WorkoutSessionDto>;
  refreshActiveSession: () => Promise<WorkoutSessionDto | null>;
  setActiveSession: React.Dispatch<React.SetStateAction<WorkoutSessionDto | null>>;
}

const ActiveWorkoutContext = createContext<ActiveWorkoutContextType | undefined>(undefined);

export function ActiveWorkoutProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [activeSession, setActiveSessionRaw] = useState<WorkoutSessionDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user?.id]);

  // Persisting state setter: every change to activeSession is mirrored synchronously to
  // localStorage (survives sudden app kill / phone switch-off) and asynchronously to IndexedDB.
  const setActiveSession: React.Dispatch<React.SetStateAction<WorkoutSessionDto | null>> =
    useCallback(action => {
      setActiveSessionRaw(prev => {
        const next =
          typeof action === 'function'
            ? (action as (_p: WorkoutSessionDto | null) => WorkoutSessionDto | null)(prev)
            : action;

        const uid = userIdRef.current;
        if (uid) {
          writeLocalActiveSession(uid, next);
        }
        if (next) {
          offlineDB.saveActiveSession(next).catch(() => {});
        } else {
          offlineDB.clearActiveSession().catch(() => {});
        }
        return next;
      });
    }, []);

  // Reconcile active session safely: hydrate locally first, flush offline queue,
  // and never wipe local workout state on transient network / cold-start errors.
  const refreshActiveSession = useCallback(async (): Promise<WorkoutSessionDto | null> => {
    if (!user) {
      setActiveSessionRaw(null);
      setLoading(false);
      return null;
    }

    // 1. Instant local recovery from localStorage or IndexedDB
    let localSession = readLocalActiveSession(user.id);
    if (!localSession) {
      try {
        const idbSession = (await offlineDB.getActiveSession()) as WorkoutSessionDto | null;
        if (idbSession && idbSession.userId === user.id) {
          localSession = idbSession;
          writeLocalActiveSession(user.id, idbSession);
        }
      } catch {
        // Ignore IndexedDB read errors
      }
    }

    if (localSession) {
      setActiveSessionRaw(prev => prev ?? localSession);
      setLoading(false);
    }

    // If offline, stay on the locally persisted workout
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLoading(false);
      return localSession;
    }

    try {
      // 2. Flush any queued offline set/workout edits BEFORE fetching from server
      await syncEngine.processQueue().catch(() => {});
      const pendingCount = await offlineDB.getQueueCount().catch(() => 0);

      // If unsynced mutations remain, keep local session so edits are never overwritten
      if (pendingCount > 0 && localSession) {
        return localSession;
      }

      // 3. Fetch authoritative active session from server
      const serverSession = await sessionsApi.getActive();
      if (serverSession) {
        writeLocalActiveSession(user.id, serverSession);
        offlineDB.saveActiveSession(serverSession).catch(() => {});
        setActiveSessionRaw(serverSession);
        return serverSession;
      }

      // Server explicitly confirmed no active session AND no pending local mutations
      if (pendingCount === 0) {
        writeLocalActiveSession(user.id, null);
        offlineDB.clearActiveSession().catch(() => {});
        setActiveSessionRaw(null);
      }
      return null;
    } catch {
      // Transient error / cold start / connection drop: preserve local workout!
      return localSession;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void refreshActiveSession();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authLoading, refreshActiveSession]);

  // Handle phone locking, OTP app-switching, tab backgrounding, and reconnecting
  useEffect(() => {
    const handleResume = () => {
      if (document.visibilityState === 'visible' && user) {
        void refreshActiveSession();
      }
    };

    const handleOnline = () => {
      if (user) {
        void refreshActiveSession();
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleOnline);
    };
  }, [user, refreshActiveSession]);

  // Live timer interval calculation based on startedAt
  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (!activeSession || !activeSession.startedAt) {
      return;
    }

    const startTime = new Date(activeSession.startedAt).getTime();

    const updateTimer = () => {
      const now = Date.now();
      const diffInSeconds = Math.max(0, Math.floor((now - startTime) / 1000));
      setElapsedSeconds(diffInSeconds);
    };

    const initTimeout = setTimeout(updateTimer, 0);
    timerRef.current = setInterval(updateTimer, 1000);

    return () => {
      clearTimeout(initTimeout);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [activeSession]);

  // Screen Wake Lock API to prevent device display from dimming during active workout tracking
  useEffect(() => {
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;

    const requestWakeLock = async () => {
      if (typeof window !== 'undefined' && 'wakeLock' in navigator && activeSession) {
        try {
          const nav = navigator as Navigator & {
            wakeLock?: { request: (_type: 'screen') => Promise<{ release: () => Promise<void> }> };
          };
          if (nav.wakeLock) {
            wakeLockSentinel = await nav.wakeLock.request('screen');
          }
        } catch {
          // Wake lock rejected or unsupported
        }
      }
    };

    if (activeSession) {
      void requestWakeLock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && activeSession) {
        void requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {});
        wakeLockSentinel = null;
      }
    };
  }, [activeSession]);

  // Format seconds to HH:MM:SS or MM:SS
  const formatTime = (totalSecs: number): string => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const pad = (n: number) => String(n).padStart(2, '0');

    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  // Start a new workout session (and persist immediately)
  const startWorkout = async (
    payload: StartWorkoutSessionPayload = {},
  ): Promise<WorkoutSessionDto> => {
    setLoading(true);
    try {
      const session = await sessionsApi.start(payload);
      setActiveSession(session);
      router.push('/workouts/active');
      return session;
    } finally {
      setLoading(false);
    }
  };

  const effectiveElapsedSeconds = activeSession?.startedAt ? elapsedSeconds : 0;

  return (
    <ActiveWorkoutContext.Provider
      value={{
        activeSession,
        loading,
        elapsedSeconds: effectiveElapsedSeconds,
        formattedTime: formatTime(effectiveElapsedSeconds),
        startWorkout,
        refreshActiveSession,
        setActiveSession,
      }}
    >
      {children}
    </ActiveWorkoutContext.Provider>
  );
}

export function useActiveWorkout() {
  const context = useContext(ActiveWorkoutContext);
  if (!context) {
    throw new Error('useActiveWorkout must be used within an ActiveWorkoutProvider');
  }
  return context;
}
