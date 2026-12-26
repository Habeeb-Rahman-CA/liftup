'use client';

import React, { useId } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useModalLock } from '@/hooks/use-modal-lock';

const MAX_WIDTH_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
} as const;

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidth?: keyof typeof MAX_WIDTH_CLASSES;
  disableClose?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  maxWidth = 'md',
  disableClose = false,
  children,
  className,
}: ModalProps) {
  useModalLock(isOpen, onClose, disableClose);
  const titleId = useId();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-safe bg-black/80 overscroll-none touch-none animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget && !disableClose) onClose();
      }}
    >
      <div
        className={cn(
          'relative w-full modal-safe-bounds flex flex-col bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-150 touch-auto',
          MAX_WIDTH_CLASSES[maxWidth],
          className,
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={e => e.stopPropagation()}
      >
        {/* Standard LiftUp Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400"
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-sm sm:text-base font-semibold text-zinc-100 truncate"
              >
                {title}
              </h2>
              {subtitle && <p className="text-[11px] text-zinc-400 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            disabled={disableClose}
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 disabled:opacity-50 transition-colors shrink-0 cursor-pointer touch-manipulation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
