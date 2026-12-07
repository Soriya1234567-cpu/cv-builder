'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, FileCheck2, Languages, Layers } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { AUTH_CHANGED_EVENT, authApi } from '@/lib/api-client';

/** Public landing page introducing guest-first bilingual CV creation. */
export default function HomePage(): React.JSX.Element {
  const { messages } = useI18n();
  const { landing, nav } = messages;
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
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <section className="max-w-3xl space-y-6">
        <Badge>{landing.badge}</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">{landing.title}</h1>
        <p className="text-base text-slate-600 sm:text-lg">{landing.subtitle}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button size="lg" asChild>
            <Link href="/builder">
              <span>{signedIn ? nav.builder : landing.primaryCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          {signedIn === true ? (
            <Button size="lg" variant="outline" asChild>
              <Link href="/dashboard">{nav.dashboard}</Link>
            </Button>
          ) : signedIn === false ? (
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">{landing.secondaryCta}</Link>
            </Button>
          ) : null}
        </div>
      </section>

      <section className="mt-16 space-y-6">
        <h2 className="text-xl font-semibold text-slate-900">{landing.highlightsTitle}</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardHeader>
                  <Icon className="h-6 w-6 text-emerald-700" aria-hidden="true" />
                  <CardTitle className="pt-2">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{item.body}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
