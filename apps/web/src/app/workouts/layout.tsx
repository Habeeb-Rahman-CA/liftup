import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Workout Schedule',
  description: 'Manage workout schedule groups, weekly splits, and daily workout overrides.',
};

export default function WorkoutsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
