'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button, Input, Label } from '@cv-builder/ui';
import { AuthCard } from '@/components/auth-card';
import { useI18n } from '@/i18n/context';
import { ApiClientError, authApi } from '@/lib/api-client';

function ResetPasswordForm(): React.JSX.Element {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { messages } = useI18n();
  const { auth } = messages;

  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError(auth.verifyMissingToken);
      return;
    }
    if (password !== confirmPassword) {
      setError(auth.passwordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title={auth.resetTitle} subtitle={auth.resetSubtitle}>
      {done ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{auth.resetDoneNotice}</p>
          <Button className="w-full" asChild>
            <Link href="/login">{auth.backToLogin}</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">{auth.passwordLabel}</Label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm">{auth.confirmPasswordLabel}</Label>
            <Input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {auth.resetButton}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}

/** Password reset completion page consuming ?token= query parameter. */
export default function ResetPasswordPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <ResetPasswordForm />
    </React.Suspense>
  );
}
