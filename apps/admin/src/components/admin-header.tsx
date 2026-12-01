'use client';

import * as React from 'react';
import Link from 'next/link';
import { Globe, ShieldCheck } from 'lucide-react';
import { Button } from '@cv-builder/ui';
import { useAdminI18n } from '@/i18n/context';

/** Top navigation header for the administration console. */
export function AdminHeader(): React.JSX.Element {
  const { locale, messages, setLocale } = useAdminI18n();

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <span>{messages.brand}</span>
        </Link>
        <div className="flex items-center gap-2">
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
          <Button variant="outline" size="sm" asChild>
            <Link href="/login">{messages.signIn}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
