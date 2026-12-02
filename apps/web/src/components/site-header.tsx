'use client';

import * as React from 'react';
import Link from 'next/link';
import { FileText, Globe } from 'lucide-react';
import { Button } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';

/** Top navigation bar with Khmer/English locale switcher and primary routes. */
export function SiteHeader(): React.JSX.Element {
  const { locale, messages, setLocale } = useI18n();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <FileText className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <span>{messages.brand}</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Main navigation">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/templates">{messages.nav.templates}</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/builder">{messages.nav.builder}</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild className="hidden md:inline-flex">
            <Link href="/billing">{messages.nav.billing}</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/dashboard">{messages.nav.dashboard}</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLocale(locale === 'en' ? 'km' : 'en')}
            aria-label={messages.nav.languageLabel}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'en' ? 'ខ្មែរ' : 'EN'}</span>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/login">{messages.nav.login}</Link>
          </Button>
          <Button size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/register">{messages.nav.register}</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
