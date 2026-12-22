'use client';

import React from 'react';
import { Check, ToggleLeft, ToggleRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ checked, onChange, label, disabled = false, className }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex items-center gap-2 text-left select-none touch-manipulation disabled:opacity-50 cursor-pointer',
        className,
      )}
    >
      <span
        className={cn(
          'flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors',
          checked
            ? 'bg-emerald-600 border-emerald-500 text-zinc-950'
            : 'bg-zinc-900 border-zinc-700 hover:border-zinc-500',
        )}
      >
        {checked && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
      {label && <span className="text-xs text-zinc-300">{label}</span>}
    </button>
  );
}

export interface SwitchCardProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function SwitchCard({
  checked,
  onChange,
  title,
  subtitle,
  icon,
  disabled = false,
  className,
}: SwitchCardProps) {
  return (
    <div
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={() => !disabled && onChange(!checked)}
      onKeyDown={e => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      className={cn(
        'p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors select-none',
        checked
          ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-100'
          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700',
        disabled && 'opacity-50 pointer-events-none',
        className,
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && (
          <div
            className={cn(
              'p-1.5 rounded-lg border shrink-0',
              checked
                ? 'bg-emerald-900 border-emerald-700 text-emerald-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-400',
            )}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-semibold text-xs truncate">{title}</p>
          {subtitle && <p className="text-[10px] text-zinc-400 truncate">{subtitle}</p>}
        </div>
      </div>

      <div className="text-zinc-400 hover:text-zinc-200 pl-2 shrink-0">
        {checked ? (
          <ToggleRight className="h-7 w-7 text-emerald-400" />
        ) : (
          <ToggleLeft className="h-7 w-7 text-zinc-500" />
        )}
      </div>
    </div>
  );
}
