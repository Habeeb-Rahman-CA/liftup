'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'p-8 sm:p-10 text-center space-y-3 bg-zinc-900/40 rounded-2xl border border-zinc-800/60',
        className,
      )}
    >
      {icon && <div className="flex justify-center text-zinc-600">{icon}</div>}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-zinc-300">{title}</h3>
        {description && (
          <p className="text-xs text-zinc-500 max-w-sm mx-auto leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-1 flex justify-center">{action}</div>}
    </div>
  );
}
