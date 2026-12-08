'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import type { BillingEntitlementsResponse, TemplateCatalogItem } from '@cv-builder/types';
import { Badge } from '@cv-builder/ui';
import { TemplateGallery } from '@/components/templates/template-gallery';
import { useI18n } from '@/i18n/context';
import { paymentsApi } from '@/lib/api-client';

function TemplatesMarketplaceContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeId = searchParams.get('resumeId');
  const { messages } = useI18n();
  const { templates: t, landing } = messages;
  const [entitlements, setEntitlements] = React.useState<BillingEntitlementsResponse | null>(null);

  React.useEffect(() => {
    paymentsApi
      .getEntitlements()
      .then((ent) => setEntitlements(ent))
      .catch(() => setEntitlements(null));
  }, []);

  function handleSelect(template: TemplateCatalogItem): void {
    const params = new URLSearchParams();
    if (resumeId) params.set('id', resumeId);
    params.set('template', template.slug);
    router.push(`/builder?${params.toString()}`);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/40 via-slate-50 to-slate-50">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-12">
        <div className="space-y-2.5">
          <Badge className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{landing.trustLine}</span>
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t.title}</h1>
          <p className="max-w-2xl text-sm text-slate-600 sm:text-base">{t.subtitle}</p>
        </div>

        <TemplateGallery
          hasActiveSubscription={entitlements?.hasActiveSubscription ?? false}
          unlockedSlugs={entitlements?.unlockedTemplateSlugs ?? []}
          onSelect={handleSelect}
        />
      </div>
    </div>
  );
}

/** Curated 6 Khmer/English template showcase page. */
export default function TemplatesPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <TemplatesMarketplaceContent />
    </React.Suspense>
  );
}
