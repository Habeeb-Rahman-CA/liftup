import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Master Library',
  description: 'Browse and manage exercises, muscle groups, and the food nutrition database.',
};

export default function ExercisesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
