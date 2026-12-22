'use client';

import React from 'react';
import { ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SortButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  prefix?: string;
}

export function SortButton({ label, prefix = 'Sort:', className, ...props }: SortButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'h-9 px-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors select-none touch-manipulation active:scale-95 cursor-pointer',
        className,
      )}
      {...props}
    >
      <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
      {prefix && <span className="hidden sm:inline text-zinc-400 text-[11px]">{prefix}</span>}
      <span className="text-zinc-200">{label}</span>
    </button>
  );
}
