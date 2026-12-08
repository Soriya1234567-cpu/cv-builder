'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Languages,
  Layers,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { TemplateMiniature } from '@/components/templates/template-gallery';
import { useI18n } from '@/i18n/context';
import { AUTH_CHANGED_EVENT, authApi } from '@/lib/api-client';
import { LOCAL_TEMPLATE_CATALOG } from '@/lib/templates-catalog';

/** Public landing page featuring the 6 curated designs, Bakong KHQR pricing, and bilingual highlights. */
export default function HomePage(): React.JSX.Element {
  const { locale, messages } = useI18n();
  const { landing, nav, templates: templatesMsg } = messages;
  const [signedIn, setSignedIn] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    const checkSession = (): void => {
      authApi
        .me()
        .then(() => setSignedIn(true))
        .catch(() => setSignedIn(false));
    };
    checkSession();
    window.addEventListener(AUTH_CHANGED_EVENT, checkSession);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, checkSession);
  }, []);

  const features = [
    {
      icon: Languages,
      title: landing.highlights.bilingualTitle,
      body: landing.highlights.bilingualBody,
    },
    {
      icon: Layers,
      title: landing.highlights.structuredTitle,
      body: landing.highlights.structuredBody,
    },
    {
      icon: FileCheck2,
      title: landing.highlights.exportTitle,
      body: landing.highlights.exportBody,
    },
  ];

  return (
    <div className="bg-slate-50">
      {/* Hero section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/60">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-200/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <Badge className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-semibold text-emerald-900">
              <Sparkles className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>{landing.badge}</span>
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              {landing.title}
            </h1>
            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">{landing.subtitle}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button
                size="lg"
                asChild
                className="rounded-xl bg-emerald-600 px-6 text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
              >
                <Link href="/builder">
                  <span>{signedIn ? nav.builder : landing.primaryCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              {signedIn === true ? (
                <Button size="lg" variant="outline" asChild className="rounded-xl border-slate-300 bg-white">
                  <Link href="/dashboard">{nav.dashboard}</Link>
                </Button>
              ) : (
                <Button size="lg" variant="outline" asChild className="rounded-xl border-slate-300 bg-white">
                  <Link href="/templates">{landing.browseTemplatesCta}</Link>
                </Button>
              )}
              {signedIn === false && (
                <Button size="lg" variant="ghost" asChild className="rounded-xl text-slate-700">
                  <Link href="/login">{landing.secondaryCta}</Link>
                </Button>
              )}
            </div>
            <p className="text-xs font-medium text-slate-500">{landing.trustLine}</p>
          </div>

          {/* Interactive 6-template visual preview collage */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/90 bg-white/80 p-4 shadow-xl shadow-slate-900/5 backdrop-blur sm:p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {LOCAL_TEMPLATE_CATALOG.slice(0, 6).map((tpl) => {
                  const name = locale === 'km' && tpl.nameKm ? tpl.nameKm : tpl.nameEn;
                  return (
                    <Link
                      key={tpl.slug}
                      href={`/builder?template=${encodeURIComponent(tpl.slug)}`}
                      className="group block rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-white hover:shadow-md"
                    >
                      <TemplateMiniature slug={tpl.engineKey || tpl.slug} hasPhoto={tpl.hasPhoto} />
                      <p className="mt-1.5 truncate text-center text-[11px] font-semibold text-slate-700 group-hover:text-emerald-700">
                        {name}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent 2-option Bakong KHQR Pricing */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-2 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {landing.pricingTitle}
          </h2>
          <p className="text-sm text-slate-600 sm:text-base">{landing.pricingSubtitle}</p>
        </div>

        <div className="mx-auto mt-8 grid max-w-4xl gap-6 md:grid-cols-2">
          <Card className="flex flex-col justify-between rounded-2xl border-slate-200/90 bg-white shadow-sm">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-bold text-slate-900">{landing.singleCvTitle}</CardTitle>
                <QrCode className="h-5 w-5 text-rose-600" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold tracking-tight text-slate-900">{landing.singleCvPrice}</p>
              <CardDescription className="text-sm text-slate-600">{landing.singleCvDesc}</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button variant="outline" className="w-full rounded-xl" asChild>
                <Link href="/builder">{landing.primaryCta}</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-emerald-600 bg-white shadow-lg shadow-emerald-900/5">
            <div className="bg-emerald-600 px-4 py-1.5 text-center text-xs font-semibold tracking-wide text-white">
              {messages.billing.bundleBadge}
            </div>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-bold text-slate-900">{landing.bundleTitle}</CardTitle>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold tracking-tight text-emerald-700">{landing.bundlePrice}</p>
              <CardDescription className="text-sm text-slate-600">{landing.bundleDesc}</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button className="w-full rounded-xl bg-emerald-600 text-white hover:bg-emerald-700" asChild>
                <Link href="/billing">{messages.billing.choosePlan}</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 6 Signature Designs Section */}
      <section className="border-y border-slate-200/80 bg-white py-14">
        <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">{landing.showcaseTitle}</h2>
              <p className="text-sm text-slate-600">{landing.showcaseSubtitle}</p>
            </div>
            <Button variant="outline" asChild className="rounded-xl">
              <Link href="/templates">
                <span>{landing.browseTemplatesCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {LOCAL_TEMPLATE_CATALOG.map((item) => {
              const title = locale === 'km' && item.nameKm ? item.nameKm : item.nameEn;
              const desc = locale === 'km' && item.descriptionKm ? item.descriptionKm : item.descriptionEn;
              return (
                <Link
                  key={item.slug}
                  href={`/builder?template=${encodeURIComponent(item.slug)}`}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50 transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-white hover:shadow-md"
                >
                  <div className="p-3.5">
                    <TemplateMiniature slug={item.engineKey || item.slug} hasPhoto={item.hasPhoto} />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                        {title}
                      </p>
                      {desc && <p className="truncate text-xs text-slate-500">{desc}</p>}
                    </div>
                    <Badge variant="outline" className="shrink-0 text-[11px]">
                      {templatesMsg.useTemplate}
                    </Badge>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Core Highlights */}
      <section className="mx-auto max-w-6xl space-y-6 px-4 py-14 sm:px-6">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">{landing.highlightsTitle}</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="pt-3 text-base font-bold text-slate-900">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-slate-600">
                    {item.body}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
