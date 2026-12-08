'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, QrCode, Receipt, Sparkles } from 'lucide-react';
import type {
  BillingEntitlementsResponse,
  BillingPlanCode,
  BillingPlanSummary,
  InvoiceSummary,
  KhqrCheckoutResponse,
  PaymentSummary,
} from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { KhqrCheckoutModal } from '@/components/billing/khqr-checkout-modal';
import { useI18n } from '@/i18n/context';
import { authApi, paymentsApi } from '@/lib/api-client';
import { formatPaymentAmount } from '@/lib/format-money';

/** Billing, 2,500 KHR per-CV vs $3 / 10-CV Bakong KHQR plans, quota tracker, and invoices. */
export default function BillingPage(): React.JSX.Element {
  const { messages } = useI18n();
  const { billing, nav } = messages;

  const [signedIn, setSignedIn] = React.useState<boolean | null>(null);
  const [plans, setPlans] = React.useState<BillingPlanSummary[]>([]);
  const [entitlements, setEntitlements] = React.useState<BillingEntitlementsResponse | null>(null);
  const [payments, setPayments] = React.useState<PaymentSummary[]>([]);
  const [invoices, setInvoices] = React.useState<InvoiceSummary[]>([]);
  const [checkout, setCheckout] = React.useState<KhqrCheckoutResponse | null>(null);
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null);

  const loadBilling = React.useCallback(async () => {
    const planRes = await paymentsApi.listPlans().catch(() => ({ plans: [] }));
    setPlans(planRes.plans);

    try {
      await authApi.me();
      setSignedIn(true);
      const [ent, hist] = await Promise.all([paymentsApi.getEntitlements(), paymentsApi.getHistory()]);
      setEntitlements(ent);
      setPayments(hist.payments);
      setInvoices(hist.invoices);
    } catch {
      setSignedIn(false);
    }
  }, []);

  React.useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  async function handleStartPlanCheckout(planCode: BillingPlanCode): Promise<void> {
    setBusyPlan(planCode);
    try {
      const created = await paymentsApi.createCheckout({
        purpose: 'SUBSCRIPTION',
        provider: 'KHQR',
        planCode,
      });
      setCheckout(created);
    } finally {
      setBusyPlan(null);
    }
  }

  const quota = entitlements?.cvQuota;
  const quotaPct = quota && quota.limit > 0 ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{billing.title}</h1>
          <p className="text-sm text-slate-600 sm:text-base">{billing.subtitle}</p>
        </div>

        {signedIn === false && (
          <Card className="rounded-2xl border-amber-200 bg-amber-50/80">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
              <p className="text-sm font-medium text-amber-950">{billing.signInRequired}</p>
              <Button size="sm" asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700">
                <Link href="/login">{nav.login}</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base font-bold text-slate-900">{billing.activePlanTitle}</CardTitle>
              {entitlements?.hasActiveSubscription ? (
                <Badge className="bg-emerald-600 text-white">ACTIVE</Badge>
              ) : (
                <Badge variant="secondary">WATERMARKED</Badge>
              )}
            </div>
            <CardDescription className="text-sm text-slate-600">
              {entitlements?.activeSubscription
                ? `${entitlements.activeSubscription.planCode} (${entitlements.activeSubscription.status})`
                : billing.noActivePlan}
            </CardDescription>
          </CardHeader>
          {quota && (
            <CardContent className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-800">{billing.quotaTitle}</span>
                <span className="font-bold text-emerald-700">
                  {quota.used} / {quota.limit} ({quota.remaining} {billing.quotaRemaining})
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${
                    quota.remaining === 0 ? 'bg-amber-500' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              {quota.remaining === 0 && (
                <p className="text-xs font-medium text-amber-700">{billing.quotaExhausted}</p>
              )}
            </CardContent>
          )}
        </Card>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{billing.plansTitle}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {/* Option 1: 2,500 KHR per CV */}
            <Card className="flex flex-col justify-between rounded-2xl border-slate-200/90 bg-white shadow-sm">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-bold text-slate-900">{billing.singleCvTitle}</CardTitle>
                  <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
                    {billing.singleCvPrice}
                  </Badge>
                </div>
                <CardDescription className="text-sm leading-relaxed text-slate-600">
                  {billing.singleCvBody}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" asChild className="w-full rounded-xl">
                  <Link href="/dashboard">
                    <QrCode className="h-4 w-4 text-rose-600" aria-hidden="true" />
                    <span>{billing.singleCvAction}</span>
                  </Link>
                </Button>
              </CardContent>
            </Card>

            {/* Option 2: $3 / 10 CVs Subscription */}
            {plans.map((plan) => (
              <Card
                key={plan.planCode}
                className="relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-emerald-600 bg-white shadow-md"
              >
                <div className="flex items-center gap-1.5 bg-emerald-600 px-4 py-1 text-xs font-semibold text-white">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{billing.bundleBadge}</span>
                </div>
                <CardHeader className="space-y-2">
                  <CardTitle className="flex items-center justify-between text-base font-bold text-slate-900">
                    <span>{plan.name}</span>
                    <Badge className="bg-emerald-100 text-emerald-900">
                      {formatPaymentAmount(plan.amountCents, plan.currency)}
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-sm text-slate-600">
                    {plan.cvLimit ?? 10} CVs · {plan.currency} / {plan.interval}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    type="button"
                    disabled={!signedIn || busyPlan === plan.planCode}
                    onClick={() => void handleStartPlanCheckout(plan.planCode)}
                    className="w-full rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{billing.choosePlan}</span>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {signedIn && (
          <>
            <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-bold text-slate-900">
                  {billing.unlockedTemplatesTitle}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {entitlements && entitlements.unlockedResumeIds.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {entitlements.unlockedResumeIds.map((id) => (
                      <Badge key={id} variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-800">
                        CV #{id.slice(0, 8)}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">{billing.noUnlockedTemplates}</p>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base font-bold text-slate-900">{billing.paymentsTitle}</CardTitle>
                </CardHeader>
                <CardContent>
                  {payments.length === 0 ? (
                    <p className="text-sm text-slate-500">{billing.noPayments}</p>
                  ) : (
                    <ul className="space-y-2.5 text-sm">
                      {payments.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between border-b border-slate-100 pb-2.5 last:border-0"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{p.purpose}</p>
                            <p className="text-xs text-slate-500">
                              {new Date(p.createdAt).toLocaleString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-900">
                              {formatPaymentAmount(p.amountCents, p.currency)}
                            </p>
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

              <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Receipt className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    <span>{billing.invoicesTitle}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {invoices.length === 0 ? (
                    <p className="text-sm text-slate-500">{billing.noInvoices}</p>
                  ) : (
                    <ul className="space-y-2.5 text-sm">
                      {invoices.map((inv) => (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between border-b border-slate-100 pb-2.5 last:border-0"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{inv.invoiceNumber}</p>
                            <p className="text-xs text-slate-500">
                              {new Date(inv.issuedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-900">
                              {formatPaymentAmount(inv.amountCents, inv.currency)}
                            </p>
                            <Badge>{inv.status}</Badge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}

        <KhqrCheckoutModal
          checkout={checkout}
          onClose={() => setCheckout(null)}
          onPaid={() => void loadBilling()}
        />
      </div>
    </div>
  );
}
