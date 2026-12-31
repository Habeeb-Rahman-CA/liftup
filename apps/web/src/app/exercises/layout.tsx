import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Exercises',
  description: 'Browse, search, and manage your exercises and muscle groups.',
};

export default function ExercisesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
