'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';

/** Localized English/Khmer Privacy Policy page. */
export default function PrivacyPage(): React.JSX.Element {
  const { messages } = useI18n();
  const { privacy } = messages;

  const sections = [
    { title: privacy.dataCollectedTitle, body: privacy.dataCollectedBody },
    { title: privacy.controlTitle, body: privacy.controlBody },
    { title: privacy.paymentsTitle, body: privacy.paymentsBody },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold text-slate-900">{privacy.title}</h1>
        <p className="text-xs font-medium text-slate-600">{privacy.updatedAt}</p>
        <p className="pt-2 text-base text-slate-700">{privacy.intro}</p>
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
    </div>
  );
}
