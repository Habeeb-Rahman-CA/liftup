import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your LiftUp account to access your workout schedules and training logs.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
