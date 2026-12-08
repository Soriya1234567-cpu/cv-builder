import type { Metadata } from 'next';
import { Noto_Sans_Khmer, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { I18nProvider } from '@/i18n/context';
import { SiteFooter } from '@/components/site-footer';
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

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.WEB_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'CV Builder KH — Khmer & English Resume Builder',
    template: '%s | CV Builder KH',
  },
  description:
    'Create professional Khmer and English CVs in minutes with 6 curated A4 designs, Bakong KHQR verification, and selectable-text PDF export.',
  openGraph: {
    title: 'CV Builder KH — Khmer & English Resume Builder',
    description:
      'Build bilingual Khmer and English resumes with template-independent JSON, instant design switching, and A4 PDF export.',
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['km_KH'],
  },
};

/** Root application layout loading English and Khmer fonts, landmarks, and i18n context. */
export default function RootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en" data-locale="en" className={`${plusJakarta.variable} ${notoKhmer.variable}`}>
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <I18nProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-none focus:ring-2 focus:ring-emerald-900"
          >
            Skip to main content
          </a>
          <SiteHeader />
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}
