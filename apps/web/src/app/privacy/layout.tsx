import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — CV Builder KH',
  description: 'How CV Builder KH handles your resume data, privacy controls, and KHQR payment records.',
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <>{children}</>;
}
