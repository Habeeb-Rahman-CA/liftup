'use client';

import React from 'react';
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
        'p-3 rounded-xl bg-red-950/60 border border-red-900/80 text-red-300 text-xs flex items-center justify-between gap-3',
        className,
      )}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-red-400 hover:text-red-200 shrink-0 font-medium"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
