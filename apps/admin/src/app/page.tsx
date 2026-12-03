'use client';

import * as React from 'react';
import Link from 'next/link';
import { CreditCard, DollarSign, FileDown, FileStack, FileText, ShieldAlert, Users } from 'lucide-react';
import type {
  AdminAuditLogRow,
  AdminOverviewResponse,
  AdminPaymentRow,
  AdminSubscriptionRow,
  AdminTemplateRow,
  AdminUserRow,
  UserRole,
} from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '@cv-builder/ui';
import { useAdminI18n } from '@/i18n/context';
import { AdminApiError, adminAuthApi, adminConsoleApi } from '@/lib/admin-api';

type AdminTab = 'overview' | 'users' | 'templates' | 'payments' | 'auditLogs';

/** Full ADMIN-guarded console for overview KPIs, users, templates, KHQR payments, and audit logs. */
export default function AdminOverviewPage(): React.JSX.Element {
  const { locale, messages } = useAdminI18n();

  const [tab, setTab] = React.useState<AdminTab>('overview');
  const [authState, setAuthState] = React.useState<'loading' | 'ok' | 'unauthenticated' | 'forbidden'>('loading');
  const [overview, setOverview] = React.useState<AdminOverviewResponse | null>(null);
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = React.useState('');
  const [templates, setTemplates] = React.useState<AdminTemplateRow[]>([]);
  const [priceDrafts, setPriceDrafts] = React.useState<Record<string, string>>({});
  const [payments, setPayments] = React.useState<AdminPaymentRow[]>([]);
  const [subscriptions, setSubscriptions] = React.useState<AdminSubscriptionRow[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AdminAuditLogRow[]>([]);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async (search = '') => {
    try {
      const me = await adminAuthApi.me();
      if (me.user.role !== 'ADMIN') {
        setAuthState('forbidden');
        return;
      }
      const [ov, usr, tpl, pay, sub, logs] = await Promise.all([
        adminConsoleApi.overview(),
        adminConsoleApi.listUsers(search),
        adminConsoleApi.listTemplates(),
        adminConsoleApi.listPayments(),
        adminConsoleApi.listSubscriptions(),
        adminConsoleApi.listAuditLogs(),
      ]);
      setOverview(ov);
      setUsers(usr.users);
      setTemplates(tpl.templates);
      setPriceDrafts(Object.fromEntries(tpl.templates.map((t) => [t.id, String(t.priceCents)])));
      setPayments(pay.payments);
      setSubscriptions(sub.subscriptions);
      setAuditLogs(logs.logs);
      setAuthState('ok');
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 403) {
        setAuthState('forbidden');
      } else {
        setAuthState('unauthenticated');
      }
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleRoleChange(userId: string, role: UserRole): Promise<void> {
    setBusyId(userId);
    try {
      const res = await adminConsoleApi.updateUser(userId, { role });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
    } finally {
      setBusyId(null);
    }
  }

  async function handleTemplateUpdate(
    templateId: string,
    patch: { isPublished?: boolean; isPremium?: boolean; priceCents?: number },
  ): Promise<void> {
    setBusyId(templateId);
    try {
      const res = await adminConsoleApi.updateTemplate(templateId, patch);
      setTemplates((prev) => prev.map((t) => (t.id === templateId ? res.template : t)));
      setPriceDrafts((prev) => ({ ...prev, [templateId]: String(res.template.priceCents) }));
    } finally {
      setBusyId(null);
    }
  }

  if (authState === 'unauthenticated' || authState === 'forbidden') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              <span>
                {authState === 'forbidden'
                  ? messages.rbacForbiddenTitle
                  : messages.rbacUnauthorizedTitle}
              </span>
            </CardTitle>
            <CardDescription>
              {authState === 'forbidden'
                ? messages.rbacForbiddenBody
                : messages.rbacUnauthorizedBody}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/login">{messages.signIn}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totals = overview?.totals;
  const kpiCards = [
    { label: messages.metrics.users, value: totals ? String(totals.users) : '—', icon: Users },
    { label: messages.metrics.resumes, value: totals ? String(totals.resumes) : '—', icon: FileText },
    {
      label: messages.metrics.templates,
      value: totals ? `${totals.publishedTemplates} / ${totals.templates}` : '—',
      icon: FileStack,
    },
    {
      label: messages.metrics.revenue,
      value: totals ? `$${(totals.revenueCents / 100).toFixed(2)}` : '—',
      icon: DollarSign,
    },
    {
      label: messages.metrics.paidPayments,
      value: totals ? String(totals.paidPayments) : '—',
      icon: CreditCard,
    },
    {
      label: messages.metrics.activeSubscriptions,
      value: totals ? String(totals.activeSubscriptions) : '—',
      icon: ShieldAlert,
    },
    {
      label: messages.metrics.pdfExports,
      value: totals ? String(totals.pdfExports) : '—',
      icon: FileDown,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{messages.overviewTitle}</h1>
          <p className="text-sm text-slate-600">{messages.overviewSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={messages.overviewTitle}>
          {(['overview', 'users', 'templates', 'payments', 'auditLogs'] as const).map((key) => (
            <Button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              size="sm"
              variant={tab === key ? 'default' : 'outline'}
              onClick={() => setTab(key)}
            >
              {messages.tabs[key]}
            </Button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.label}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardDescription>{stat.label}</CardDescription>
                    <Icon className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{messages.payments.recentTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              {!overview || overview.recentPayments.length === 0 ? (
                <p className="text-sm text-slate-500">{messages.payments.empty}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-xs text-slate-500">
                        <th className="py-2 pr-4">{messages.payments.user}</th>
                        <th className="py-2 pr-4">{messages.payments.purpose}</th>
                        <th className="py-2 pr-4">{messages.payments.amount}</th>
                        <th className="py-2 pr-4">{messages.payments.status}</th>
                        <th className="py-2">{messages.payments.date}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.recentPayments.map((p) => (
                        <tr key={p.id} className="border-b last:border-0">
                          <td className="py-2 pr-4 font-medium">{p.userEmail}</td>
                          <td className="py-2 pr-4">{p.purpose}</td>
                          <td className="py-2 pr-4">${(p.amountCents / 100).toFixed(2)}</td>
                          <td className="py-2 pr-4">
                            <Badge variant={p.status === 'PAID' ? 'default' : 'secondary'}>
                              {p.status}
                            </Badge>
                          </td>
                          <td className="py-2 text-xs text-slate-500">
                            {new Date(p.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'users' && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>{messages.tabs.users}</CardTitle>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadAll(userSearch);
              }}
              className="flex gap-2"
            >
              <Input
                value={userSearch}
                placeholder={messages.users.searchPlaceholder}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-64"
              />
            </form>
          </CardHeader>
          <CardContent>
            {users.length === 0 ? (
              <p className="text-sm text-slate-500">{messages.users.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs text-slate-500">
                      <th className="py-2 pr-4">{messages.users.email}</th>
                      <th className="py-2 pr-4">{messages.users.name}</th>
                      <th className="py-2 pr-4">{messages.users.resumes}</th>
                      <th className="py-2 pr-4">{messages.users.payments}</th>
                      <th className="py-2 pr-4">{messages.users.status}</th>
                      <th className="py-2">{messages.users.role}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b last:border-0">
                        <td className="py-2 pr-4 font-medium">{u.email}</td>
                        <td className="py-2 pr-4">{u.fullName ?? '—'}</td>
                        <td className="py-2 pr-4">{u.resumesCount}</td>
                        <td className="py-2 pr-4">{u.paymentsCount}</td>
                        <td className="py-2 pr-4">
                          <Badge variant={u.deletedAt ? 'warning' : 'default'}>
                            {u.deletedAt ? messages.users.deleted : messages.users.active}
                          </Badge>
                        </td>
                        <td className="py-2">
                          <select
                            aria-label={`${messages.users.role}: ${u.email}`}
                            disabled={busyId === u.id}
                            value={u.role}
                            onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                            className="h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                          >
                            <option value="USER">USER</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'templates' && (
        <Card>
          <CardHeader>
            <CardTitle>{messages.tabs.templates}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs text-slate-500">
                    <th className="py-2 pr-4">{messages.templates.name}</th>
                    <th className="py-2 pr-4">{messages.templates.category}</th>
                    <th className="py-2 pr-4">{messages.templates.published}</th>
                    <th className="py-2 pr-4">{messages.templates.tier}</th>
                    <th className="py-2 pr-4">{messages.templates.priceUsd}</th>
                    <th className="py-2">{messages.templates.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {templates.map((tpl) => (
                    <tr key={tpl.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">
                        {locale === 'km' && tpl.nameKm ? tpl.nameKm : tpl.nameEn}
                      </td>
                      <td className="py-2 pr-4 text-xs text-slate-600">
                        {tpl.style} · {tpl.industry}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge variant={tpl.isPublished ? 'default' : 'secondary'}>
                          {tpl.isPublished ? 'Published' : 'Hidden'}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4">
                        <Badge variant={tpl.isPremium ? 'warning' : 'outline'}>
                          {tpl.isPremium ? messages.templates.premiumLabel : messages.templates.freeLabel}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4">
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={0}
                            aria-label={`${messages.templates.priceUsd}: ${tpl.nameEn}`}
                            value={priceDrafts[tpl.id] ?? String(tpl.priceCents)}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [tpl.id]: e.target.value }))
                            }
                            className="h-8 w-24 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === tpl.id}
                            onClick={() =>
                              void handleTemplateUpdate(tpl.id, {
                                priceCents: Number(priceDrafts[tpl.id] ?? tpl.priceCents) || 0,
                              })
                            }
                          >
                            {messages.templates.savePrice}
                          </Button>
                        </div>
                      </td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === tpl.id}
                            onClick={() =>
                              void handleTemplateUpdate(tpl.id, { isPublished: !tpl.isPublished })
                            }
                          >
                            {tpl.isPublished
                              ? messages.templates.unpublishToggle
                              : messages.templates.publishToggle}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === tpl.id}
                            onClick={() =>
                              void handleTemplateUpdate(tpl.id, { isPremium: !tpl.isPremium })
                            }
                          >
                            {tpl.isPremium
                              ? messages.templates.freeLabel
                              : messages.templates.premiumLabel}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'payments' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{messages.payments.allPaymentsTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <p className="text-sm text-slate-500">{messages.payments.empty}</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">{p.userEmail}</p>
                        <p className="text-xs text-slate-500">
                          {p.purpose}
                          {p.templateSlug ? ` · ${p.templateSlug}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">${(p.amountCents / 100).toFixed(2)}</p>
                        <Badge variant={p.status === 'PAID' ? 'default' : 'secondary'}>
                          {p.status}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{messages.payments.subscriptionsTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              {subscriptions.length === 0 ? (
                <p className="text-sm text-slate-500">{messages.payments.empty}</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {subscriptions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">{s.userEmail}</p>
                        <p className="text-xs text-slate-500">
                          {s.planCode} · {messages.payments.periodEnd}:{' '}
                          {new Date(s.currentPeriodEnd).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={s.status === 'ACTIVE' ? 'default' : 'secondary'}>
                        {s.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'auditLogs' && (
        <Card>
          <CardHeader>
            <CardTitle>{messages.tabs.auditLogs}</CardTitle>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500">{messages.auditLogs.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs text-slate-500">
                      <th className="py-2 pr-4">{messages.auditLogs.action}</th>
                      <th className="py-2 pr-4">{messages.auditLogs.actor}</th>
                      <th className="py-2 pr-4">{messages.auditLogs.entity}</th>
                      <th className="py-2 pr-4">{messages.auditLogs.ip}</th>
                      <th className="py-2">{messages.auditLogs.time}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="border-b last:border-0">
                        <td className="py-2 pr-4 font-medium">{log.action}</td>
                        <td className="py-2 pr-4">{log.actorEmail ?? 'system'}</td>
                        <td className="py-2 pr-4 text-xs text-slate-600">
                          {log.entityType}
                          {log.entityId ? ` (${log.entityId.slice(0, 8)})` : ''}
                        </td>
                        <td className="py-2 pr-4 text-xs text-slate-500">{log.ipAddress ?? '—'}</td>
                        <td className="py-2 text-xs text-slate-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
