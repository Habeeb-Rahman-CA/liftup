'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface FilterChipOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  activeDot?: boolean;
  badgeText?: string;
}

export interface FilterChipsProps<T extends string = string> {
  options: FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function FilterChips<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: FilterChipsProps<T>) {
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]',
        className,
      )}
    >
      {options.map(opt => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'px-3 py-1 rounded-xl text-xs font-medium border shrink-0 transition-colors flex items-center gap-1.5 whitespace-nowrap touch-manipulation active:scale-95 cursor-pointer',
              isSelected
                ? 'bg-emerald-950 border-emerald-700 text-emerald-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700',
            )}
          >
            {opt.activeDot !== undefined && (
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full shrink-0',
                  opt.activeDot ? 'bg-emerald-400' : 'bg-zinc-600',
                )}
              />
            )}
            <span>
              {opt.label}
              {opt.count !== undefined ? ` (${opt.count})` : ''}
            </span>
            {opt.badgeText && (
              <span className="text-[9px] uppercase tracking-wider font-mono text-emerald-400 bg-emerald-950/90 border border-emerald-900/80 px-1.5 py-0.5 rounded-md">
                {opt.badgeText}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
