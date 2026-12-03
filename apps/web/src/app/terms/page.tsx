'use client';

import * as React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';

/** Localized English/Khmer Terms of Service page. */
export default function TermsPage(): React.JSX.Element {
  const { messages } = useI18n();
  const { terms } = messages;

  const sections = [
    { title: terms.serviceTitle, body: terms.serviceBody },
    { title: terms.accountsTitle, body: terms.accountsBody },
    { title: terms.billingTitle, body: terms.billingBody },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold text-slate-900">{terms.title}</h1>
        <p className="text-xs font-medium text-slate-600">{terms.updatedAt}</p>
        <p className="pt-2 text-base text-slate-700">{terms.intro}</p>
      </header>

      <div className="space-y-4">
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{section.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-700">{section.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-sm text-slate-600">
        <Link href="/privacy" className="font-medium text-emerald-700 underline hover:text-emerald-800">
          {messages.footer.privacy}
        </Link>
      </p>
    </div>
  );
}
