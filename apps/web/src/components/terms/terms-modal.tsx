'use client';

import React from 'react';
import { Button, Modal } from '@/components/ui';
import {
  Shield,
  HeartPulse,
  Scale,
  Lock,
  FileText,
  Check,
  AlertTriangle,
  UserCheck,
} from 'lucide-react';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
}

export function TermsModal({ isOpen, onClose, onAccept }: TermsModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title="Terms of Service & Health Disclaimer"
      subtitle="Version 1.0"
      icon={<FileText className="h-4 w-4" />}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs text-zinc-300 leading-relaxed">
        {/* Section 1 */}
        <div className="space-y-1.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3.5">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <h3>1. Agreement to Terms</h3>
          </div>
          <p className="text-zinc-400 text-[11px]">
            By creating an account or using LiftUp, you agree to these Terms of Service. If you do
            not agree with them, please do not register or use the app.
          </p>
        </div>

        {/* Section 2 */}
        <div className="space-y-2 rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3.5">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
            <HeartPulse className="h-3.5 w-3.5 shrink-0" />
            <h3>2. Health & Exercise Disclaimer</h3>
          </div>
          <p className="text-zinc-400 text-[11px]">
            LiftUp is a workout log for tracking routines, sets, and progress. It does not offer
            medical advice, physical therapy, or personal coaching.
          </p>
          <ul className="text-zinc-400 text-[11px] list-disc list-inside space-y-1 pl-1">
            <li>
              <strong className="text-zinc-300">Check with a doctor:</strong> Talk to a qualified
              doctor before starting heavy lifting or high-intensity training.
            </li>
            <li>
              <strong className="text-zinc-300">Stop if something feels wrong:</strong> Stop
              exercising right away and get medical help if you feel chest tightness, dizziness,
              shortness of breath, or sharp pain.
            </li>
          </ul>
        </div>

        {/* Section 3 */}
        <div className="space-y-1.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3.5">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <h3>3. Assumption of Risk</h3>
          </div>
          <p className="text-zinc-400 text-[11px]">
            Strength training and exercise carry real risks of injury, including strains, tears, and
            fractures.
          </p>
          <p className="text-zinc-400 text-[11px]">
            You perform every workout at your own risk. LiftUp and its creators are not responsible
            for injuries, equipment issues, or damages during your training sessions.
          </p>
        </div>

        {/* Section 4 */}
        <div className="space-y-1.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3.5">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <h3>4. Your Data & Privacy</h3>
          </div>
          <p className="text-zinc-400 text-[11px]">
            Your workout history, logged sets, and routines belong to you. Passwords are stored
            using cryptographic hashing and sessions use signed tokens.
          </p>
          <p className="text-zinc-400 text-[11px]">
            We do not sell, rent, or share your exercise data with advertisers or data brokers.
          </p>
        </div>

        {/* Section 5 */}
        <div className="space-y-1.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3.5">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <h3>5. Account Security & Fair Use</h3>
          </div>
          <p className="text-zinc-400 text-[11px]">
            Keep your password private. You are responsible for activity under your account. Do not
            attempt unauthorized access or automated scraping of the app.
          </p>
        </div>

        {/* Section 6 */}
        <div className="space-y-1.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3.5">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <h3>6. Changes to the App</h3>
          </div>
          <p className="text-zinc-400 text-[11px]">
            We may update features or adjust these terms over time. Continuing to use LiftUp after
            an update means you accept the revised terms.
          </p>
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-3.5 sm:p-4 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-end gap-2.5 shrink-0">
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          className="text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs h-9 px-3.5 rounded-xl"
        >
          Close
        </Button>
        {onAccept && (
          <Button
            type="button"
            onClick={onAccept}
            className="bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs h-9 px-4 rounded-xl font-medium gap-1.5 transition-colors"
          >
            <Check className="h-3.5 w-3.5" />I Accept Terms
          </Button>
        )}
      </div>
    </Modal>
  );
}
