import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service — CV Builder KH',
  description: 'Terms for using CV Builder KH, managing accounts, and unlocking Pro templates via KHQR.',
};

export default function TermsLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <>{children}</>;
}
