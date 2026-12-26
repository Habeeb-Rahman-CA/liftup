import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create Account',
  description:
    'Create a LiftUp account to track workouts, progressive overload, and daily nutrition.',
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
