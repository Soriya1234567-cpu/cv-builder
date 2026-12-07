'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Input, Label } from '@cv-builder/ui';
import { AuthCard } from '@/components/auth-card';
import { useI18n } from '@/i18n/context';
import { API_BASE_URL, ApiClientError, authApi } from '@/lib/api-client';
import { getGuestToken } from '@/lib/guest-draft';

/** Email/password and optional Google sign-in page. */
export default function LoginPage(): React.JSX.Element {
  const router = useRouter();
  const { messages } = useI18n();
  const { auth } = messages;

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [guestToken, setGuestToken] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    authApi
      .me()
      .then(() => {
        router.replace('/dashboard');
      })
      .catch(() => undefined);

    setGuestToken(getGuestToken());
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('error');
    if (oauthError === 'GOOGLE_AUTH_NOT_CONFIGURED') {
      setError(auth.googleNotConfiguredError);
    } else if (oauthError) {
      setError(auth.googleAuthFailedError);
    }
  }, [auth.googleAuthFailedError, auth.googleNotConfiguredError, router]);

  const googleAuthHref = guestToken
    ? `${API_BASE_URL}/auth/google?guestToken=${encodeURIComponent(guestToken)}`
    : `${API_BASE_URL}/auth/google`;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authApi.login({ email, password, guestToken: getGuestToken() });
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title={auth.loginTitle} subtitle={auth.loginSubtitle}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">{auth.emailLabel}</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">{auth.passwordLabel}</Label>
            <Link href="/forgot-password" className="text-xs font-medium text-emerald-700 hover:underline">
              {auth.forgotLink}
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {auth.loginButton}
        </Button>

        <Button type="button" variant="outline" className="w-full" asChild>
          <a href={googleAuthHref}>{auth.googleButton}</a>
        </Button>

        <p className="pt-2 text-center text-sm text-slate-600">
          {auth.noAccountText}{' '}
          <Link href="/register" className="font-medium text-emerald-700 hover:underline">
            {auth.registerButton}
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
