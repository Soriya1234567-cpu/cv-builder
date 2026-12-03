import type { Metadata } from 'next';
import { Noto_Sans_Khmer, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AdminI18nProvider } from '@/i18n/context';
import { AdminHeader } from '@/components/admin-header';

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
  title: 'CV Builder Admin Console',
  description: 'Administration dashboard for users, templates, KHQR payments, and audit logs.',
  robots: { index: false, follow: false },
};

/** Root admin layout loading English and Khmer fonts and accessibility landmarks. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en" data-locale="en" className={`${plusJakarta.variable} ${notoKhmer.variable}`}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AdminI18nProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-none focus:ring-2 focus:ring-emerald-900"
          >
            Skip to main content
          </a>
          <AdminHeader />
          <main id="main-content" tabIndex={-1} className="focus:outline-none">
            {children}
          </main>
        </AdminI18nProvider>
      </body>
    </html>
  );
}
