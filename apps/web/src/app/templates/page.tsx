'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { BillingEntitlementsResponse, TemplateCatalogItem } from '@cv-builder/types';
import { TemplateGallery } from '@/components/templates/template-gallery';
import { useI18n } from '@/i18n/context';
import { paymentsApi } from '@/lib/api-client';

function TemplatesMarketplaceContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeId = searchParams.get('resumeId');
  const { messages } = useI18n();
  const { templates: t } = messages;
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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t.title}</h1>
        <p className="text-sm text-slate-600 sm:text-base">{t.subtitle}</p>
      </div>

      <TemplateGallery
        hasActiveSubscription={entitlements?.hasActiveSubscription ?? false}
        unlockedSlugs={entitlements?.unlockedTemplateSlugs ?? []}
        onSelect={handleSelect}
      />
    </div>
  );
}

/** Public 30+ Khmer/English template marketplace page with attribute filters. */
export default function TemplatesPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <TemplatesMarketplaceContent />
    </React.Suspense>
  );
}
