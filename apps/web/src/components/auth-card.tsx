'use client';

import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

/** Shared centered container for authentication and onboarding forms. */
export function AuthCard({ title, subtitle, children }: AuthCardProps): React.JSX.Element {
  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-gradient-to-b from-emerald-50/60 via-slate-50 to-slate-100/70 px-4 py-12">
      <div className="pointer-events-none absolute -top-24 h-64 w-64 rounded-full bg-emerald-200/40 blur-3xl" aria-hidden="true" />
      <Card className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5">
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500" />
        <CardHeader className="space-y-1.5 pb-4 pt-6">
          <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">{title}</CardTitle>
          <CardDescription className="text-sm text-slate-600">{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="pb-7">{children}</CardContent>
      </Card>
    </div>
  );
}
