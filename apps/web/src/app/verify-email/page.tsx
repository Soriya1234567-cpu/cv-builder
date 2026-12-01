'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@cv-builder/ui';
import { AuthCard } from '@/components/auth-card';
import { useI18n } from '@/i18n/context';
import { ApiClientError, authApi } from '@/lib/api-client';

function VerifyEmailContent(): React.JSX.Element {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const { messages } = useI18n();
  const { auth } = messages;

  const [status, setStatus] = React.useState<'checking' | 'success' | 'error'>(token ? 'checking' : 'error');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(token ? null : auth.verifyMissingToken);

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;
    authApi
      .verifyEmail(token)
      .then(() => {
        if (!cancelled) setStatus('success');
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage(err instanceof ApiClientError ? err.message : auth.genericError);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, auth.genericError]);

  return (
    <AuthCard title={auth.verifyTitle} subtitle={auth.loginSubtitle}>
      <div className="space-y-4">
        {status === 'checking' && <p className="text-sm text-slate-600">{auth.verifyChecking}</p>}
        {status === 'success' && (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{auth.verifySuccess}</p>
        )}
        {status === 'error' && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMessage ?? auth.genericError}
          </p>
        )}
        <Button className="w-full" asChild>
          <Link href="/login">{auth.verifyAction}</Link>
        </Button>
      </div>
    </AuthCard>
  );
}

/** Email verification landing page consuming ?token= query parameter. */
export default function VerifyEmailPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <VerifyEmailContent />
    </React.Suspense>
  );
}
