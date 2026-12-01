'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button, Input, Label } from '@cv-builder/ui';
import { AuthCard } from '@/components/auth-card';
import { useI18n } from '@/i18n/context';
import { ApiClientError, authApi } from '@/lib/api-client';

/** Request password reset email page. */
export default function ForgotPasswordPage(): React.JSX.Element {
  const { messages } = useI18n();
  const { auth } = messages;

  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title={auth.forgotTitle} subtitle={auth.forgotSubtitle}>
      {sent ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{auth.resetSentNotice}</p>
          <Button className="w-full" asChild>
            <Link href="/login">{auth.backToLogin}</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">{auth.emailLabel}</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {auth.sendResetButton}
          </Button>

          <p className="pt-2 text-center text-sm text-slate-600">
            <Link href="/login" className="font-medium text-emerald-700 hover:underline">
              {auth.backToLogin}
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}
