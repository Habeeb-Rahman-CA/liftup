'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Sparkles, RefreshCw, X } from 'lucide-react';
import { APP_VERSION, fetchLatestRelease, isNewerVersion, type ReleaseInfo } from '@/lib/version';
import { isNativeApp } from '@/lib/runtime';

const VERSION_CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export function ServiceWorkerRegister() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [latestRelease, setLatestRelease] = useState<ReleaseInfo | null>(null);
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const dismissedVersionRef = useRef<string | null>(null);

  const checkVersion = useCallback(async (forceShow = false) => {
    if (typeof window === 'undefined' || !navigator.onLine) return false;

    const remote = await fetchLatestRelease();
    if (!remote) return false;

    const hasNewVersion = isNewerVersion(remote.version, APP_VERSION);
    if (hasNewVersion) {
      setLatestRelease(remote);
      if (forceShow || dismissedVersionRef.current !== remote.version) {
        setShowUpdatePrompt(true);
      }
      return true;
    }

    return false;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || isNativeApp()) return;

    let refreshing = false;
    const handleControllerChange = () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    };

    const hasSW = 'serviceWorker' in navigator;
    if (hasSW) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    }

    const triggerUpdatePromptForSW = async (worker: ServiceWorker) => {
      setWaitingWorker(worker);
      const remote = await fetchLatestRelease();
      if (remote) {
        setLatestRelease(remote);
      }
      setShowUpdatePrompt(true);
    };

    const registerSW = async () => {
      if (!hasSW) return;

      // Never run the PWA service worker in local development — it caches Turbopack HMR chunks
      // and causes "module factory is not available" errors after refactors.
      if (process.env.NODE_ENV !== 'production') {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map(reg => reg.unregister()));
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(key => caches.delete(key)));
          }
        } catch {
          // Ignore cleanup errors in dev
        }
        return;
      }

      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });
        registrationRef.current = registration;

        if (registration.waiting) {
          await triggerUpdatePromptForSW(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;

          installingWorker.addEventListener('statechange', () => {
            if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
              triggerUpdatePromptForSW(installingWorker);
            }
          });
        });
      } catch (error) {
        console.error('[SW] Service worker registration failed:', error);
      }
    };

    const runAllChecks = () => {
      if (document.visibilityState !== 'visible') return;
      registrationRef.current?.update().catch(() => {});
      void checkVersion(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runAllChecks();
      }
    };

    const handleOnline = () => {
      runAllChecks();
    };

    const handleManualCheck = async () => {
      registrationRef.current?.update().catch(() => {});
      const found = await checkVersion(true);
      const hasWaiting = !!registrationRef.current?.waiting;
      if (hasWaiting && registrationRef.current?.waiting) {
        await triggerUpdatePromptForSW(registrationRef.current.waiting);
      }
      window.dispatchEvent(
        new CustomEvent('liftup:check-update-result', {
          detail: { updateAvailable: found || hasWaiting },
        }),
      );
    };

    if (document.readyState === 'complete') {
      void registerSW();
    } else {
      window.addEventListener('load', registerSW, { once: true });
    }

    // Initial version check + periodic checks + foreground checks
    void checkVersion(false);
    const intervalId = window.setInterval(runAllChecks, VERSION_CHECK_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('liftup:check-update', handleManualCheck);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('liftup:check-update', handleManualCheck);
      if (hasSW) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, [checkVersion]);

  const handleReloadUpdate = async () => {
    if (isUpdating) return;
    setIsUpdating(true);

    try {
      // Clear stale SW caches so the reload fetches the latest PWA assets
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }

      // If a new service worker is waiting, activate it immediately
      const waiting = waitingWorker || registrationRef.current?.waiting;
      if (waiting) {
        waiting.postMessage({ type: 'SKIP_WAITING' });
        // Safety fallback in case controllerchange doesn't fire
        window.setTimeout(() => {
          window.location.reload();
        }, 1200);
        return;
      }

      // Otherwise trigger SW update check and hard-reload the PWA
      await registrationRef.current?.update().catch(() => {});
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    if (latestRelease?.version) {
      dismissedVersionRef.current = latestRelease.version;
    }
    setShowUpdatePrompt(false);
  };

  if (!showUpdatePrompt) {
    return null;
  }

  const displayVersion = latestRelease?.version;
  const releaseNotes = latestRelease?.notes ?? [];

  return (
    <div
      role="alert"
      className="fixed bottom-floating-safe md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-zinc-950/95 border border-emerald-800/80 shadow-2xl shadow-black/90 backdrop-blur-md p-4 space-y-3 animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-emerald-950 text-emerald-400 border border-emerald-800/80">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs sm:text-sm font-semibold text-zinc-100">
                New Version Available
              </p>
              {displayVersion && (
                <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md bg-emerald-950/90 text-emerald-300 border border-emerald-800/80">
                  v{displayVersion}
                </span>
              )}
            </div>
            {latestRelease?.title ? (
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">{latestRelease.title}</p>
            ) : (
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Reload to get the latest updates and fixes.
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isUpdating}
          onClick={handleDismiss}
          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors disabled:opacity-50 shrink-0"
          aria-label="Dismiss update prompt"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Release Notes */}
      {releaseNotes.length > 0 && (
        <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/90 p-3 max-h-36 overflow-y-auto">
          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-1.5">
            What&apos;s New
          </p>
          <ul className="space-y-1.5">
            {releaseNotes.map((note, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-[11px] text-zinc-300 leading-snug"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={isUpdating}
          onClick={handleDismiss}
          className="h-8.5 px-3 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 transition-colors disabled:opacity-50"
        >
          Later
        </button>
        <button
          type="button"
          disabled={isUpdating}
          onClick={handleReloadUpdate}
          className="h-8.5 px-3.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 touch-manipulation active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
          <span>{isUpdating ? 'Updating...' : 'Reload'}</span>
        </button>
      </div>
    </div>
  );
}
