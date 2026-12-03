import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '30+ Khmer & English CV Templates — CV Builder KH',
  description:
    'Browse ATS-friendly, modern, executive, student, and bilingual Khmer/English A4 resume templates.',
};

export default function TemplatesLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <>{children}</>;
}
