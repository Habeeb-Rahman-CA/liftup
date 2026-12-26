import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Meals & Nutrition',
  description: 'Plan daily meals and track calories, protein, carbs, and fat targets.',
};

export default function MealsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
