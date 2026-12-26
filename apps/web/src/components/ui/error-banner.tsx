'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ErrorBannerProps {
  message: string | null | undefined;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorBanner({ message, onDismiss, className }: ErrorBannerProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={cn(
        'p-3 rounded-xl bg-red-950/60 border border-red-900/80 text-red-200 text-xs flex items-start sm:items-center justify-between gap-3',
        className,
      )}
    >
      <div className="flex items-start gap-2 min-w-0">
        <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <span className="leading-relaxed break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-red-300 hover:text-red-100 shrink-0 font-medium whitespace-nowrap px-1.5 py-0.5 rounded-md transition-colors cursor-pointer touch-manipulation"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
