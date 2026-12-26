import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Update your profile, avatar color, and daily workout push notification reminders.',
};

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
