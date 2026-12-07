'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Input, Label } from '@cv-builder/ui';
import { AuthCard } from '@/components/auth-card';
import { useI18n } from '@/i18n/context';
import { API_BASE_URL, ApiClientError, authApi } from '@/lib/api-client';
import { getGuestToken } from '@/lib/guest-draft';

/** Registration page that links any existing guest CV draft token upon signup. */
export default function RegisterPage(): React.JSX.Element {
  const router = useRouter();
  const { messages } = useI18n();
  const { auth } = messages;

  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [guestToken, setGuestToken] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    authApi
      .me()
      .then(() => {
        router.replace('/dashboard');
      })
      .catch(() => undefined);
    setGuestToken(getGuestToken());
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(auth.passwordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      await authApi.register({ fullName, email, password, guestToken });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title={auth.registerTitle} subtitle={auth.registerSubtitle}>
      {success ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{auth.registerSuccessNotice}</p>
          <Button className="w-full" asChild>
            <Link href="/login">{auth.backToLogin}</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {guestToken && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{auth.guestAttachNotice}</p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="register-name">{auth.fullNameLabel}</Label>
            <Input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email">{auth.emailLabel}</Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-password">{auth.passwordLabel}</Label>
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-confirm">{auth.confirmPasswordLabel}</Label>
            <Input
              id="register-confirm"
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
            {auth.registerButton}
          </Button>

          <p className="text-center text-xs text-slate-600">
            {auth.agreementPrefix}{' '}
            <Link href="/terms" className="font-medium text-emerald-700 underline hover:text-emerald-800">
              {messages.footer.terms}
            </Link>{' '}
            {auth.andWord}{' '}
            <Link href="/privacy" className="font-medium text-emerald-700 underline hover:text-emerald-800">
              {messages.footer.privacy}
            </Link>
            .
          </p>

          <Button type="button" variant="outline" className="w-full" asChild>
            <a
              href={
                guestToken
                  ? `${API_BASE_URL}/auth/google?guestToken=${encodeURIComponent(guestToken)}`
                  : `${API_BASE_URL}/auth/google`
              }
            >
              {auth.googleButton}
            </a>
          </Button>

          <p className="pt-2 text-center text-sm text-slate-600">
            {auth.hasAccountText}{' '}
            <Link href="/login" className="font-medium text-emerald-700 hover:underline">
              {auth.loginButton}
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}
