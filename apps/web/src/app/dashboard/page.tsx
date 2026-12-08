'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Lock, Plus, QrCode, Sparkles, Trash2 } from 'lucide-react';
import type {
  BillingEntitlementsResponse,
  KhqrCheckoutResponse,
  ResumeSummary,
} from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { KhqrCheckoutModal } from '@/components/billing/khqr-checkout-modal';
import { useI18n } from '@/i18n/context';
import { authApi, paymentsApi, resumesApi, type AuthUser } from '@/lib/api-client';

/** Authenticated account, 10-CV bundle quota tracker, and resume management dashboard. */
export default function DashboardPage(): React.JSX.Element {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const { dashboard, nav } = messages;

  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = React.useState(false);
  const [resumes, setResumes] = React.useState<ResumeSummary[]>([]);
  const [entitlements, setEntitlements] = React.useState<BillingEntitlementsResponse | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [unlockingId, setUnlockingId] = React.useState<string | null>(null);
  const [checkout, setCheckout] = React.useState<KhqrCheckoutResponse | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    try {
      const res = await authApi.me();
      setUser(res.user);
      const [list, ent] = await Promise.all([
        resumesApi.list(),
        paymentsApi.getEntitlements().catch(() => null),
      ]);
      setResumes(list.resumes);
      setEntitlements(ent);
    } catch {
      setUser(null);
      setResumes([]);
      setEntitlements(null);
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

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

  async function handleUnlockResume(resumeId: string): Promise<void> {
    setUnlockingId(resumeId);
    try {
      const created = await paymentsApi.createCheckout({
        purpose: 'EXPORT_PURCHASE',
        provider: 'KHQR',
        resumeId,
      });
      setCheckout(created);
    } finally {
      setUnlockingId(null);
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

  const quota = entitlements?.cvQuota;
  const quotaPct = quota && quota.limit > 0 ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{dashboard.title}</h1>
            <p className="text-sm text-slate-600">{dashboard.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {user ? (
              <Button
                type="button"
                onClick={handleCreateResume}
                disabled={creating}
                className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{dashboard.createResume}</span>
              </Button>
            ) : (
              <Button asChild className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">
                <Link href="/builder">{dashboard.openBuilder}</Link>
              </Button>
            )}
            {user && (
              <>
                <Button variant="outline" asChild className="rounded-xl">
                  <Link href="/billing">{nav.billing}</Link>
                </Button>
                <Button variant="ghost" onClick={handleLogout} className="rounded-xl text-slate-600">
                  {nav.logout}
                </Button>
              </>
            )}
          </div>
        </div>

        {statusMessage && (
          <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{statusMessage}</p>
        )}

        <div className={`grid gap-4 ${user ? 'md:grid-cols-2' : ''}`}>
          <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold text-slate-900">
                {user ? `${dashboard.signedInAs}: ${user.email}` : authLoaded ? nav.login : dashboard.title}
              </CardTitle>
              <CardDescription className="text-sm text-slate-600">
                {user ? user.fullName ?? user.email : authLoaded ? dashboard.guestSessionNote : dashboard.subtitle}
              </CardDescription>
            </CardHeader>
            {authLoaded && !user && (
              <CardContent className="flex gap-3">
                <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700">
                  <Link href="/login">{nav.login}</Link>
                </Button>
                <Button variant="outline" asChild className="rounded-xl">
                  <Link href="/register">{nav.register}</Link>
                </Button>
              </CardContent>
            )}
          </Card>

          {user && (
            <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <span>{dashboard.quotaCardTitle}</span>
                  </CardTitle>
                  {quota && (
                    <Badge className="bg-emerald-100 text-emerald-900">
                      {quota.used} / {quota.limit}
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs text-slate-600">
                  {quota
                    ? `${quota.remaining} ${messages.billing.quotaRemaining}`
                    : dashboard.quotaCardEmpty}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {quota ? (
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        quota.remaining === 0 ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                ) : (
                  <Button size="sm" variant="outline" asChild className="rounded-xl">
                    <Link href="/billing">{messages.billing.choosePlan}</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {user && (
          <div className="space-y-3">
            {resumes.length === 0 ? (
              <Card className="rounded-2xl border-slate-200/90 bg-white">
                <CardContent className="pt-6 text-sm text-slate-600">{dashboard.noResumes}</CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {resumes.map((resume) => {
                  const isUnlocked = Boolean(
                    resume.unlockedAt ||
                      resume.unlockedBySubscriptionId ||
                      entitlements?.unlockedResumeIds.includes(resume.id),
                  );
                  return (
                    <Card
                      key={resume.id}
                      className="flex flex-col justify-between rounded-2xl border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-md"
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="truncate text-base font-bold text-slate-900">
                            {resume.title}
                          </CardTitle>
                          <Badge
                            variant={isUnlocked ? 'default' : 'warning'}
                            className={
                              isUnlocked
                                ? 'shrink-0 bg-emerald-100 text-emerald-900'
                                : 'shrink-0 bg-amber-100 text-amber-900'
                            }
                          >
                            {isUnlocked ? (
                              <span className="inline-flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                {dashboard.unlockedBadge}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                {dashboard.watermarkedBadge}
                              </span>
                            )}
                          </Badge>
                        </div>
                        <CardDescription className="text-xs text-slate-500">
                          {dashboard.lastUpdated}: {new Date(resume.updatedAt).toLocaleDateString()}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700">
                            <Link href={`/builder?id=${encodeURIComponent(resume.id)}`}>
                              {dashboard.openResume}
                            </Link>
                          </Button>
                          {!isUnlocked && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={unlockingId === resume.id}
                              onClick={() => void handleUnlockResume(resume.id)}
                              className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50"
                            >
                              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{dashboard.unlockCvButton}</span>
                            </Button>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteResume(resume.id)}
                          aria-label={`${dashboard.deleteResume}: ${resume.title}`}
                          className="rounded-xl text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {user && (
          <Card className="rounded-2xl border-red-200 bg-white">
            <CardHeader>
              <CardTitle className="text-base font-bold text-red-700">{dashboard.deleteAccountTitle}</CardTitle>
              <CardDescription className="text-sm text-slate-600">{dashboard.deleteAccountHint}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" onClick={handleDeleteAccount} className="rounded-xl">
                {dashboard.deleteAccountButton}
              </Button>
            </CardContent>
          </Card>
        )}

        <KhqrCheckoutModal
          checkout={checkout}
          onClose={() => setCheckout(null)}
          onPaid={() => void loadDashboard()}
        />
      </div>
    </div>
  );
}
