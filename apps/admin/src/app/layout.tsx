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
};

/** Root admin layout loading English and Khmer fonts. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en" data-locale="en" className={`${plusJakarta.variable} ${notoKhmer.variable}`}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AdminI18nProvider>
          <AdminHeader />
          <main>{children}</main>
        </AdminI18nProvider>
      </body>
    </html>
  );
}
