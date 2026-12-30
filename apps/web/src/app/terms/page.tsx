import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { ChevronLeft, Shield, HeartPulse, Scale, Lock, FileText } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service and exercise health disclaimer for LiftUp.',
};

const TERMS_SECTIONS = [
  {
    icon: Scale,
    title: '1. Agreement to Terms',
    body: [
      'By creating an account or using LiftUp, you agree to these Terms of Service. If you do not agree with them, please do not use the app.',
    ],
  },
  {
    icon: HeartPulse,
    title: '2. Health & Exercise Disclaimer',
    body: [
      'LiftUp is a workout log for tracking routines, sets, and progress. It does not offer medical advice, physical therapy, or personal coaching.',
    ],
    bullets: [
      'Check with a doctor before starting heavy lifting or high-intensity training.',
      'Stop exercising right away and get medical help if you feel dizzy, nauseous, short of breath, or have chest or sharp joint pain.',
    ],
  },
  {
    icon: Shield,
    title: '3. Assumption of Risk',
    body: [
      'Strength training and exercise carry real risks of injury, including strains, tears, and fractures.',
      'You perform every workout at your own risk. LiftUp and its creators are not responsible for injuries, equipment issues, or damages during your training sessions.',
    ],
  },
  {
    icon: Lock,
    title: '4. Your Data & Privacy',
    body: [
      'Your workout history, logged sets, and routines belong to you. Passwords are stored using cryptographic hashing and sessions use signed tokens.',
      'We do not sell, rent, or share your workout logs or personal details with advertisers or data brokers.',
    ],
  },
  {
    icon: FileText,
    title: '5. Account Security',
    body: [
      'Keep your password private. You are responsible for activity under your account. Let us know right away if you notice unauthorized access.',
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="flex-1 p-3.5 sm:p-8 max-w-2xl mx-auto w-full space-y-5 sm:space-y-6 pb-32 sm:pb-20">
      {/* Back Navigation & Page Header */}
      <div className="space-y-3">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Back to Settings</span>
        </Link>

        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
              Terms of Service
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              Usage terms and exercise safety disclaimer.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-emerald-800/80 bg-emerald-950/60 text-emerald-300 text-[10px] font-mono"
          >
            Version 1.0
          </Badge>
        </div>
      </div>

      {/* Unified Document Card matching LiftUp Settings/Schedule style */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Terms &amp; Health Disclaimer</h2>
            <p className="text-[11px] text-zinc-400">Effective September 24, 2026</p>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {TERMS_SECTIONS.map(section => {
            const Icon = section.icon;
            return (
              <div
                key={section.title}
                className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-semibold text-zinc-100">
                    {section.title}
                  </h3>
                </div>
                {section.body.map((paragraph, idx) => (
                  <p key={idx} className="text-xs text-zinc-400 leading-relaxed">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="text-xs text-zinc-400 list-disc list-inside space-y-1 pl-0.5 leading-relaxed">
                    {section.bullets.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
        <span>© {new Date().getFullYear()} LiftUp</span>
        <Link href="/privacy" className="text-emerald-400 hover:text-emerald-300 font-medium">
          Privacy Policy
        </Link>
      </div>
    </main>
  );
}
