'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Globe } from 'lucide-react';
import { Button } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';

/** Top navigation bar with Khmer/English locale switcher, active state, and primary routes. */
export function SiteHeader(): React.JSX.Element {
  const pathname = usePathname();
  const { locale, messages, setLocale } = useI18n();

  const navItems = [
    { href: '/templates', label: messages.nav.templates, cls: '' },
    { href: '/builder', label: messages.nav.builder, cls: '' },
    { href: '/billing', label: messages.nav.billing, cls: 'hidden md:inline-flex' },
    { href: '/dashboard', label: messages.nav.dashboard, cls: 'hidden sm:inline-flex' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold text-slate-900">
          <FileText className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <span>{messages.brand}</span>
        </Link>

        <nav className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-3" aria-label="Main navigation">
          {navItems.map((item) => (
            <Button
              key={item.href}
              variant="ghost"
              size="sm"
              asChild
              className={`px-2 sm:px-3 ${item.cls}`.trim()}
            >
              <Link href={item.href} aria-current={pathname === item.href ? 'page' : undefined}>
                {item.label}
              </Link>
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLocale(locale === 'en' ? 'km' : 'en')}
            aria-label={messages.nav.languageLabel}
            className="px-2 sm:px-3"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'en' ? 'ខ្មែរ' : 'EN'}</span>
          </Button>
          <Button variant="outline" size="sm" asChild className="px-2 sm:px-3">
            <Link href="/login" aria-current={pathname === '/login' ? 'page' : undefined}>
              {messages.nav.login}
            </Link>
          </Button>
          <Button size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/register" aria-current={pathname === '/register' ? 'page' : undefined}>
              {messages.nav.register}
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
