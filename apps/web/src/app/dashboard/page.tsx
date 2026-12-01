'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { authApi, type AuthUser } from '@/lib/api-client';

/** Authenticated account dashboard shell with logout and account deletion controls. */
export default function DashboardPage(): React.JSX.Element {
  const router = useRouter();
  const { messages } = useI18n();
  const { dashboard, nav } = messages;

  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    authApi
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null));
  }, []);

  async function handleLogout(): Promise<void> {
    await authApi.logout().catch(() => undefined);
    setUser(null);
    router.push('/login');
  }

  async function handleDeleteAccount(): Promise<void> {
    if (!window.confirm(dashboard.deleteConfirmPrompt)) return;
    await authApi.deleteAccount();
    setUser(null);
    setStatusMessage(dashboard.deleteSuccess);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{dashboard.title}</h1>
          <p className="text-sm text-slate-600">{dashboard.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/builder">{dashboard.openBuilder}</Link>
          </Button>
          {user && (
            <Button variant="outline" onClick={handleLogout}>
              {nav.logout}
            </Button>
          )}
        </div>
      </div>

      {statusMessage && (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{statusMessage}</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{user ? `${dashboard.signedInAs}: ${user.email}` : nav.login}</CardTitle>
          <CardDescription>{user ? user.fullName ?? user.email : dashboard.guestSessionNote}</CardDescription>
        </CardHeader>
        {!user && (
          <CardContent className="flex gap-3">
            <Button asChild>
              <Link href="/login">{nav.login}</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/register">{nav.register}</Link>
            </Button>
          </CardContent>
        )}
      </Card>

      {user && (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="text-red-700">{dashboard.deleteAccountTitle}</CardTitle>
            <CardDescription>{dashboard.deleteAccountHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={handleDeleteAccount}>
              {dashboard.deleteAccountButton}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
