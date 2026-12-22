'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedTabOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface SegmentedTabsProps<T extends string = string> {
  options: SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedTabs<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn('grid p-1 rounded-2xl bg-zinc-900/90 border border-zinc-800 gap-1', className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(opt => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs sm:text-sm font-medium border transition-all touch-manipulation active:scale-[0.99] cursor-pointer',
              isActive
                ? 'bg-emerald-950/80 border-emerald-800/80 text-emerald-300 shadow-sm'
                : 'bg-transparent border-transparent text-zinc-400 hover:text-zinc-200',
            )}
          >
            {opt.icon}
            <span className="truncate">
              {opt.label}
              {opt.count !== undefined ? ` (${opt.count})` : ''}
            </span>
          </button>
        );
      })}
    </div>
  );
}
