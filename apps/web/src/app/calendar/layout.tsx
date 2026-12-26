import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Workout Calendar',
  description: 'Track monthly workout consistency, streaks, and log or edit past training days.',
};

export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
