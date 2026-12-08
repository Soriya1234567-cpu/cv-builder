'use client';

import * as React from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { useI18n } from '@/i18n/context';

/** Accessible site footer linking templates, builder, privacy, and terms pages. */
export function SiteFooter(): React.JSX.Element {
  const { messages } = useI18n();
  const { brand, footer } = messages;

  return (
    <footer className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold text-slate-900">{brand}</p>
            <p className="text-xs text-slate-500">{footer.tagline}</p>
          </div>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-xs font-medium sm:text-sm">
          <Link href="/templates" className="text-slate-600 transition-colors hover:text-emerald-700">
            {footer.templates}
          </Link>
          <Link href="/builder" className="text-slate-600 transition-colors hover:text-emerald-700">
            {footer.builder}
          </Link>
          <Link href="/privacy" className="text-slate-600 transition-colors hover:text-emerald-700">
            {footer.privacy}
          </Link>
          <Link href="/terms" className="text-slate-600 transition-colors hover:text-emerald-700">
            {footer.terms}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
