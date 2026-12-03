'use client';

import * as React from 'react';
import Link from 'next/link';
import { useI18n } from '@/i18n/context';

/** Accessible site footer linking public builder, marketplace, privacy, and terms pages. */
export function SiteFooter(): React.JSX.Element {
  const { messages } = useI18n();
  const { footer } = messages;

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>{footer.tagline}</p>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
          <Link href="/templates" className="hover:text-slate-900 hover:underline">
            {footer.templates}
          </Link>
          <Link href="/builder" className="hover:text-slate-900 hover:underline">
            {footer.builder}
          </Link>
          <Link href="/privacy" className="hover:text-slate-900 hover:underline">
            {footer.privacy}
          </Link>
          <Link href="/terms" className="hover:text-slate-900 hover:underline">
            {footer.terms}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
