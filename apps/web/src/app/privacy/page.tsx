import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { ChevronLeft, Shield, Database, Lock, Bell, Trash2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How LiftUp stores, protects, and lets you delete your workout and account data.',
};

const PRIVACY_SECTIONS = [
  {
    icon: Database,
    title: '1. Information We Collect',
    body: ['LiftUp only stores the details you enter to run your account and workout log:'],
    bullets: [
      'Account details: email address, display name, avatar color, and timezone.',
      'Training data: workout schedules, custom exercises, logged sets, weights, reps, durations, and calendar entries.',
      'Notification preferences and device subscription details if you turn on workout reminders.',
    ],
  },
  {
    icon: Lock,
    title: '2. How We Use & Protect Your Data',
    body: [
      'Your data is used only to show your workouts, sync your logs across devices, and send reminders you enable. Passwords are stored using cryptographic hashing, and API traffic uses HTTPS with signed authentication tokens.',
      'We do not sell, rent, or share your personal or workout data with advertisers or data brokers.',
    ],
  },
  {
    icon: Bell,
    title: '3. Local Storage & Notifications',
    body: [
      'To keep your workout safe if you lose signal or close the app, LiftUp stores your active session and sign-in tokens locally on your device using browser/app storage and IndexedDB. You can turn off workout reminders anytime in Settings.',
    ],
  },
  {
    icon: Trash2,
    title: '4. Deleting Your Account & Data',
    body: [
      'You can permanently delete your account and all workout history at any time from Settings -> Delete Account inside the app. Once confirmed, your account, schedules, custom exercises, sessions, and notification subscriptions are removed immediately.',
    ],
  },
];

export default function PrivacyPage() {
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
              Privacy Policy
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              How your account and workout data are stored and protected.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-emerald-800/80 bg-emerald-950/60 text-emerald-300 text-[10px] font-mono"
          >
            Updated Dec 30, 2026
          </Badge>
        </div>
      </div>

      {/* Unified Document Card matching LiftUp Settings/Schedule style */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-950 border border-emerald-800 text-emerald-400">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Data &amp; Privacy</h2>
            <p className="text-[11px] text-zinc-400">
              Plain-language summary of how LiftUp handles data
            </p>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {PRIVACY_SECTIONS.map(section => {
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
        <Link href="/terms" className="text-emerald-400 hover:text-emerald-300 font-medium">
          Terms of Service
        </Link>
      </div>
    </main>
  );
}
