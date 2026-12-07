'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import type { ResumeSummary } from '@cv-builder/types';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { authApi, resumesApi, type AuthUser } from '@/lib/api-client';

/** Authenticated account and resume management dashboard. */
export default function DashboardPage(): React.JSX.Element {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const { dashboard, nav } = messages;

  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = React.useState(false);
  const [resumes, setResumes] = React.useState<ResumeSummary[]>([]);
  const [creating, setCreating] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    authApi
      .me()
      .then(async (res) => {
        setUser(res.user);
        const list = await resumesApi.list();
        setResumes(list.resumes);
      })
      .catch(() => {
        setUser(null);
        setResumes([]);
      })
      .finally(() => {
        setAuthLoaded(true);
      });
  }, []);

  async function handleCreateResume(): Promise<void> {
    setCreating(true);
    try {
      const created = await resumesApi.create({
        title: dashboard.newResumeTitle,
        locale,
      });
      router.push(`/builder?id=${encodeURIComponent(created.resume.id)}`);
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteResume(id: string): Promise<void> {
    await resumesApi.remove(id);
    setResumes((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleLogout(): Promise<void> {
    await authApi.logout().catch(() => undefined);
    setUser(null);
    setResumes([]);
    router.push('/login');
  }

  async function handleDeleteAccount(): Promise<void> {
    if (!window.confirm(dashboard.deleteConfirmPrompt)) return;
    await authApi.deleteAccount();
    setUser(null);
    setResumes([]);
    setStatusMessage(dashboard.deleteSuccess);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{dashboard.title}</h1>
          <p className="text-sm text-slate-600">{dashboard.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user ? (
            <Button type="button" onClick={handleCreateResume} disabled={creating}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{dashboard.createResume}</span>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/builder">{dashboard.openBuilder}</Link>
            </Button>
          )}
          {user && (
            <>
              <Button variant="outline" asChild>
                <Link href="/billing">{nav.billing}</Link>
              </Button>
              <Button variant="outline" onClick={handleLogout}>
                {nav.logout}
              </Button>
            </>
          )}
        </div>
      </div>

      {statusMessage && (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{statusMessage}</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {user ? `${dashboard.signedInAs}: ${user.email}` : authLoaded ? nav.login : dashboard.title}
          </CardTitle>
          <CardDescription>
            {user ? user.fullName ?? user.email : authLoaded ? dashboard.guestSessionNote : dashboard.subtitle}
          </CardDescription>
        </CardHeader>
        {authLoaded && !user && (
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
        <div className="space-y-3">
          {resumes.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-sm text-slate-600">{dashboard.noResumes}</CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {resumes.map((resume) => (
                <Card key={resume.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="truncate text-base">{resume.title}</CardTitle>
                    <CardDescription>
                      {dashboard.lastUpdated}: {new Date(resume.updatedAt).toLocaleDateString()}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between gap-2 pt-2">
                    <Button size="sm" asChild>
                      <Link href={`/builder?id=${encodeURIComponent(resume.id)}`}>
                        {dashboard.openResume}
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDeleteResume(resume.id)}
                      aria-label={`${dashboard.deleteResume}: ${resume.title}`}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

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
