'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { emptyGuestDraft, loadGuestDraft, saveGuestDraft, type GuestDraftBasics } from '@/lib/guest-draft';

/** Guest-ready CV builder shell with local browser autosave and live A4 preview. */
export default function BuilderPage(): React.JSX.Element {
  const { messages } = useI18n();
  const { builder } = messages;
  const [draft, setDraft] = React.useState<GuestDraftBasics>(emptyGuestDraft);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    setDraft(loadGuestDraft());
    setHydrated(true);
  }, []);

  function updateField(field: keyof Omit<GuestDraftBasics, 'updatedAt'>, value: string): void {
    const next: GuestDraftBasics = {
      ...draft,
      [field]: value,
      updatedAt: new Date().toISOString(),
    };
    setDraft(next);
    saveGuestDraft(next);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge>{builder.badge}</Badge>
            {hydrated && draft.updatedAt && <span className="text-xs text-emerald-800">{builder.savedLocally}</span>}
          </div>
          <p className="text-sm text-emerald-950">{builder.guestBanner}</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/register">{builder.guestCta}</Link>
        </Button>
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">{builder.title}</h1>
        <p className="text-sm text-slate-600">{builder.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{builder.editorHeading}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cv-name">{builder.nameLabel}</Label>
                <Input
                  id="cv-name"
                  placeholder={builder.namePlaceholder}
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv-title">{builder.jobTitleLabel}</Label>
                <Input
                  id="cv-title"
                  placeholder={builder.jobTitlePlaceholder}
                  value={draft.jobTitle}
                  onChange={(e) => updateField('jobTitle', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv-email">{builder.emailLabel}</Label>
                <Input
                  id="cv-email"
                  type="email"
                  value={draft.email}
                  onChange={(e) => updateField('email', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv-phone">{builder.phoneLabel}</Label>
                <Input id="cv-phone" value={draft.phone} onChange={(e) => updateField('phone', e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cv-location">{builder.locationLabel}</Label>
              <Input
                id="cv-location"
                value={draft.location}
                onChange={(e) => updateField('location', e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cv-summary">{builder.summaryLabel}</Label>
              <textarea
                id="cv-summary"
                rows={4}
                placeholder={builder.summaryPlaceholder}
                value={draft.summary}
                onChange={(e) => updateField('summary', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-100/70">
          <CardHeader>
            <CardTitle>{builder.previewHeading}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="aspect-[210/297] w-full rounded-lg border border-slate-300 bg-white p-6 shadow-sm">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-xl font-bold text-slate-900">
                  {draft.fullName.trim() || builder.namePlaceholder}
                </h2>
                <p className="text-sm font-medium text-emerald-700">
                  {draft.jobTitle.trim() || builder.jobTitlePlaceholder}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {[draft.email, draft.phone, draft.location].filter(Boolean).join(' · ') || 'Phnom Penh, Cambodia'}
                </p>
              </div>
              <div className="mt-4 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {builder.summaryLabel}
                </h3>
                <p className="whitespace-pre-line text-sm text-slate-700">
                  {draft.summary.trim() || builder.summaryPlaceholder}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
