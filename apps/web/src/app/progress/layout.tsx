import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Progress',
  description: 'Analyze strength progression, personal records, volume trends, and consistency.',
};

export default function ProgressLayout({ children }: { children: React.ReactNode }) {
  return children;
}
