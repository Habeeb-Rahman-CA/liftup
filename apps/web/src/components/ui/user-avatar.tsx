'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export const AVATAR_COLORS = [
  {
    id: 'emerald',
    label: 'Emerald',
    gradient: 'from-emerald-950 via-emerald-800 to-teal-700 border-emerald-600/60 text-emerald-100',
    swatch: 'bg-gradient-to-tr from-emerald-900 to-teal-600 border-emerald-500/70',
  },
  {
    id: 'blue',
    label: 'Ocean',
    gradient: 'from-blue-950 via-blue-800 to-sky-700 border-blue-600/60 text-blue-100',
    swatch: 'bg-gradient-to-tr from-blue-900 to-sky-600 border-blue-500/70',
  },
  {
    id: 'violet',
    label: 'Violet',
    gradient: 'from-violet-950 via-violet-800 to-purple-700 border-violet-600/60 text-violet-100',
    swatch: 'bg-gradient-to-tr from-violet-900 to-purple-600 border-violet-500/70',
  },
  {
    id: 'rose',
    label: 'Rose',
    gradient: 'from-rose-950 via-rose-800 to-pink-700 border-rose-600/60 text-rose-100',
    swatch: 'bg-gradient-to-tr from-rose-900 to-pink-600 border-rose-500/70',
  },
  {
    id: 'amber',
    label: 'Amber',
    gradient: 'from-amber-950 via-amber-800 to-orange-700 border-amber-600/60 text-amber-100',
    swatch: 'bg-gradient-to-tr from-amber-900 to-orange-600 border-amber-500/70',
  },
  {
    id: 'zinc',
    label: 'Slate',
    gradient: 'from-zinc-900 via-zinc-700 to-zinc-600 border-zinc-500/60 text-zinc-100',
    swatch: 'bg-gradient-to-tr from-zinc-800 to-zinc-500 border-zinc-400/70',
  },
] as const;

export type AvatarColorId = (typeof AVATAR_COLORS)[number]['id'];

export function resolveAvatarColor(value?: string | null): (typeof AVATAR_COLORS)[number] {
  const match = AVATAR_COLORS.find(c => c.id === value);
  return match || AVATAR_COLORS[0];
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 sm:h-8.5 sm:w-8.5 text-xs sm:text-sm',
  md: 'h-11 w-11 text-base',
  lg: 'h-14 w-14 text-xl',
} as const;

export interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  color?: string | null;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export function UserAvatar({ name, email, color, size = 'sm', className }: UserAvatarProps) {
  const palette = resolveAvatarColor(color);
  const initialChar = (name?.trim() || email?.trim() || 'U').charAt(0).toUpperCase();

  return (
    <div
      className={cn(
        'relative shrink-0 rounded-full overflow-hidden bg-gradient-to-tr border flex items-center justify-center shadow-sm select-none',
        palette.gradient,
        SIZE_CLASSES[size],
        className,
      )}
    >
      <span className="font-mono font-bold leading-none">{initialChar}</span>
    </div>
  );
}
