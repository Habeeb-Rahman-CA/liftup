'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ExpandableCardProps {
  id?: string;
  expanded: boolean;
  onToggle: () => void;
  header: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function ExpandableCard({
  id,
  expanded,
  onToggle,
  header,
  actions,
  children,
  className,
  bodyClassName,
}: ExpandableCardProps) {
  return (
    <div
      id={id}
      className={cn(
        'rounded-2xl border transition-all duration-150 overflow-hidden bg-zinc-900',
        expanded ? 'border-zinc-700' : 'border-zinc-800/90 hover:border-zinc-700',
        className,
      )}
    >
      <div
        onClick={onToggle}
        className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
      >
        <div className="min-w-0 flex-1">{header}</div>

        <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
          {actions}
          <button
            type="button"
            onClick={onToggle}
            aria-label={expanded ? 'Collapse' : 'Expand'}
            aria-expanded={expanded}
            className="h-8 w-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 touch-manipulation active:scale-95 transition-colors cursor-pointer"
          >
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform duration-200',
                expanded && 'rotate-180 text-emerald-400',
              )}
            />
          </button>
        </div>
      </div>

      {expanded && (
        <div
          className={cn(
            'border-t border-zinc-800/80 bg-zinc-950/60 p-3 sm:p-4 space-y-3 animate-in fade-in duration-150',
            bodyClassName,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}
