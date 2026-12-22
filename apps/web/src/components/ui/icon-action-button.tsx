'use client';

import React from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface IconActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md';
}

const VARIANT_STYLES = {
  ghost: 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 border-transparent',
  outline: 'border-zinc-800 bg-zinc-950 hover:bg-zinc-900 text-zinc-400 hover:text-zinc-100',
  danger: 'text-zinc-500 hover:text-red-400 hover:bg-red-950/30 border-transparent',
} as const;

const SIZE_STYLES = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-8.5 w-8.5 rounded-xl',
} as const;

export function IconActionButton({
  variant = 'ghost',
  size = 'sm',
  className,
  children,
  ...props
}: IconActionButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center border transition-colors touch-manipulation active:scale-95 disabled:opacity-40 cursor-pointer shrink-0',
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function EditButton({
  variant = 'ghost',
  size = 'sm',
  title = 'Edit',
  ...props
}: Omit<IconActionButtonProps, 'children'>) {
  return (
    <IconActionButton
      variant={variant}
      size={size}
      title={title}
      aria-label={props['aria-label'] || title}
      {...props}
    >
      <Edit2 className="h-3.5 w-3.5" />
    </IconActionButton>
  );
}

export function DeleteButton({
  variant = 'danger',
  size = 'sm',
  title = 'Delete',
  className,
  ...props
}: Omit<IconActionButtonProps, 'children'>) {
  return (
    <IconActionButton
      variant={variant}
      size={size}
      title={title}
      aria-label={props['aria-label'] || title}
      className={cn(
        variant === 'outline' && 'hover:text-red-400 hover:border-red-900/60',
        className,
      )}
      {...props}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </IconActionButton>
  );
}
