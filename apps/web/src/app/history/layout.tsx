import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'History',
  description: 'Review past workout sessions, exercise logs, and daily nutrition history.',
};

export default function HistoryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
