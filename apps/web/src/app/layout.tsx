import type { Metadata } from 'next';
import { Noto_Sans_Khmer, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { I18nProvider } from '@/i18n/context';
import { SiteHeader } from '@/components/site-header';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const notoKhmer = Noto_Sans_Khmer({
  subsets: ['khmer'],
  variable: '--font-khmer',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CV Builder KH — Khmer & English Resume Builder',
  description: 'Create professional Khmer and English CVs in minutes with live preview and A4 PDF export.',
};

/** Root application layout loading English and Khmer fonts and i18n context. */
export default function RootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en" data-locale="en" className={`${plusJakarta.variable} ${notoKhmer.variable}`}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <I18nProvider>
          <SiteHeader />
          <main>{children}</main>
        </I18nProvider>
      </body>
    </html>
  );
}
