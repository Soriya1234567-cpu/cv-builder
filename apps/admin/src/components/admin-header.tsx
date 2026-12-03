'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Globe, LogOut, ShieldCheck } from 'lucide-react';
import { Button } from '@cv-builder/ui';
import { useAdminI18n } from '@/i18n/context';
import { adminAuthApi } from '@/lib/admin-api';

/** Top navigation header for the administration console. */
export function AdminHeader(): React.JSX.Element {
  const router = useRouter();
  const { locale, messages, setLocale } = useAdminI18n();
  const [adminEmail, setAdminEmail] = React.useState<string | null>(null);

  React.useEffect(() => {
    adminAuthApi
      .me()
      .then((res) => setAdminEmail(res.user.email))
      .catch(() => setAdminEmail(null));
  }, []);

  async function handleSignOut(): Promise<void> {
    await adminAuthApi.logout().catch(() => undefined);
    setAdminEmail(null);
    router.push('/login');
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <span>{messages.brand}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {adminEmail && <span className="hidden text-xs text-slate-500 sm:inline">{adminEmail}</span>}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLocale(locale === 'en' ? 'km' : 'en')}
            aria-label={messages.languageLabel}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'en' ? 'ខ្មែរ' : 'EN'}</span>
          </Button>
          {adminEmail ? (
            <Button type="button" variant="outline" size="sm" onClick={() => void handleSignOut()}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{messages.signOut}</span>
            </Button>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href="/login">{messages.signIn}</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
