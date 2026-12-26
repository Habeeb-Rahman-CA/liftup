import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard',
  description:
    "View today's scheduled workout, daily nutrition targets, and quick training actions.",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
