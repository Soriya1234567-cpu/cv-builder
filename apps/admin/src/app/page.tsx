'use client';

import * as React from 'react';
import { CreditCard, FileStack, History, Users } from 'lucide-react';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { useAdminI18n } from '@/i18n/context';

/** Admin overview shell for Sprint 1–2 before Sprint 9–10 API wiring. */
export default function AdminOverviewPage(): React.JSX.Element {
  const { messages } = useAdminI18n();

  const stats = [
    { label: messages.metrics.users, value: '—', icon: Users },
    { label: messages.metrics.templates, value: '—', icon: FileStack },
    { label: messages.metrics.payments, value: '—', icon: CreditCard },
    { label: messages.metrics.auditLogs, value: '—', icon: History },
  ];

  const panels = [
    { title: messages.sections.usersTitle, body: messages.sections.usersBody },
    { title: messages.sections.templatesTitle, body: messages.sections.templatesBody },
    { title: messages.sections.paymentsTitle, body: messages.sections.paymentsBody },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{messages.overviewTitle}</h1>
          <p className="text-sm text-slate-600">{messages.overviewSubtitle}</p>
        </div>
        <Badge variant="secondary">Sprint 1–2 Shell</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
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

      <div className="grid gap-6 md:grid-cols-3">
        {panels.map((panel) => (
          <Card key={panel.title}>
            <CardHeader>
              <CardTitle>{panel.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>{panel.body}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
