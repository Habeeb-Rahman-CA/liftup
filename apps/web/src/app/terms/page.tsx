import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield, HeartPulse, Scale, Lock, FileText } from 'lucide-react';

export default function TermsPage() {
  return (
    <div className="min-h-svh bg-zinc-950 text-zinc-100 p-4 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-8 py-6 sm:py-10">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-5">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/liftup-dark.png"
              alt="LiftUp"
              width={110}
              height={30}
              priority
              className="h-8 w-auto object-contain"
            />
          </Link>
          <Link href="/register">
            <Button
              variant="outline"
              size="sm"
              className="border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 text-xs h-8"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              Back to Register
            </Button>
          </Link>
        </div>

        {/* Title */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-950 text-emerald-400 border border-emerald-800 text-[11px] font-medium">
            <FileText className="h-3.5 w-3.5" />
            Legal Documentation
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
            Terms of Service & Health Disclaimer
          </h1>
          <p className="text-xs text-zinc-500">
            Effective Date: September 24, 2026 • Version 1.0.0
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-6 text-sm text-zinc-300 leading-relaxed">
          {/* Section 1 */}
          <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-base">
              <Scale className="h-4 w-4" />
              <h2>1. Agreement to Terms</h2>
            </div>
            <p className="text-xs text-zinc-400">
              By creating an account or using LiftUp, you agree to these Terms of Service. If you do
              not agree with them, please do not use the app.
            </p>
          </div>

          {/* Section 2 */}
          <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-base">
              <HeartPulse className="h-4 w-4" />
              <h2>2. Health & Exercise Disclaimer</h2>
            </div>
            <p className="text-xs text-zinc-400">
              LiftUp is a workout log for tracking routines, sets, and progress. It does not offer
              medical advice, physical therapy, or personal coaching.
            </p>
            <ul className="text-xs text-zinc-400 list-disc list-inside space-y-1.5 pl-1">
              <li>
                <strong>Check with a doctor:</strong> Talk to a qualified doctor before starting
                heavy lifting or high-intensity training.
              </li>
              <li>
                <strong>Listen to your body:</strong> Stop exercising right away and get medical
                help if you feel dizzy, nauseous, short of breath, or have chest or sharp joint
                pain.
              </li>
            </ul>
          </div>

          {/* Section 3 */}
          <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-base">
              <Shield className="h-4 w-4" />
              <h2>3. Assumption of Risk</h2>
            </div>
            <p className="text-xs text-zinc-400">
              Strength training and exercise carry real risks of injury, including strains, tears,
              and fractures.
            </p>
            <p className="text-xs text-zinc-400">
              You perform every workout at your own risk. LiftUp and its creators are not
              responsible for injuries, equipment issues, or damages during your training sessions.
            </p>
          </div>

          {/* Section 4 */}
          <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-base">
              <Lock className="h-4 w-4" />
              <h2>4. Your Data & Privacy</h2>
            </div>
            <p className="text-xs text-zinc-400">
              Your workout history, logged sets, and routines belong to you. Passwords are stored
              using cryptographic hashing and sessions use signed tokens.
            </p>
            <p className="text-xs text-zinc-400">
              We do not sell, rent, or share your workout logs or personal details with advertisers
              or data brokers.
            </p>
          </div>

          {/* Section 5 */}
          <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-base">
              <FileText className="h-4 w-4" />
              <h2>5. Account Security</h2>
            </div>
            <p className="text-xs text-zinc-400">
              Keep your password private. You are responsible for activity under your account. Let
              us know right away if you notice unauthorized access.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-800 pt-6 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} LiftUp. All rights reserved. Built for strength progression.
        </div>
      </div>
    </div>
  );
}
