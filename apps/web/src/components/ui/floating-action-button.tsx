'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FloatingActionButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  icon?: React.ReactNode;
  label: string;
}

export function FloatingActionButton({
  icon,
  label,
  className,
  ...props
}: FloatingActionButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'fixed bottom-floating-safe md:bottom-8 right-4 sm:right-6 z-40 h-13 w-13 rounded-full bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 flex items-center justify-center transition-transform active:scale-95 touch-manipulation cursor-pointer shadow-lg shadow-black/80 disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {icon ?? <Plus className="h-6 w-6" />}
    </button>
  );
}
