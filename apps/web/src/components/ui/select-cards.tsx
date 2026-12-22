'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOptionItem<T extends string = string> {
  value: T;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export interface SelectOptionListProps<T extends string = string> {
  options: SelectOptionItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SelectOptionList<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: SelectOptionListProps<T>) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {options.map(opt => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'w-full p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-colors select-none touch-manipulation active:scale-[0.99] cursor-pointer',
              isSelected
                ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-100'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700',
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {opt.icon && (
                <div
                  className={cn(
                    'p-1.5 rounded-lg border shrink-0',
                    isSelected
                      ? 'bg-emerald-900 border-emerald-700 text-emerald-300'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-400',
                  )}
                >
                  {opt.icon}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-xs truncate">{opt.title}</p>
                {opt.subtitle && (
                  <p className="text-[10px] text-zinc-400 truncate">{opt.subtitle}</p>
                )}
              </div>
            </div>

            <div
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                isSelected
                  ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                  : 'border-zinc-700 bg-zinc-950',
              )}
            >
              {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
            </div>
          </button>
        );
      })}
    </div>
  );
}
