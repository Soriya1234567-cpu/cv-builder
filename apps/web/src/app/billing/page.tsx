'use client';

import * as React from 'react';
import Link from 'next/link';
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

/** Billing, KHQR upgrade plans, unlocked templates, and invoice history page. */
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

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{billing.title}</h1>
        <p className="text-sm text-slate-600">{billing.subtitle}</p>
      </div>

      {signedIn === false && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
            <p className="text-sm text-amber-900">{billing.signInRequired}</p>
            <Button size="sm" asChild>
              <Link href="/login">{nav.login}</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{billing.activePlanTitle}</CardTitle>
          <CardDescription>
            {entitlements?.activeSubscription
              ? `${entitlements.activeSubscription.planCode} (${entitlements.activeSubscription.status})`
              : billing.noActivePlan}
          </CardDescription>
        </CardHeader>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">{billing.plansTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {plans.map((plan) => (
            <Card key={plan.planCode}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{plan.name}</span>
                  <Badge>${(plan.amountCents / 100).toFixed(2)}</Badge>
                </CardTitle>
                <CardDescription>
                  {plan.currency} / {plan.interval}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  disabled={!signedIn || busyPlan === plan.planCode}
                  onClick={() => void handleStartPlanCheckout(plan.planCode)}
                >
                  {billing.choosePlan}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {signedIn && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{billing.unlockedTemplatesTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              {entitlements && entitlements.unlockedTemplateSlugs.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {entitlements.unlockedTemplateSlugs.map((slug) => (
                    <Badge key={slug}>{slug}</Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">{billing.noUnlockedTemplates}</p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{billing.paymentsTitle}</CardTitle>
              </CardHeader>
              <CardContent>
                {payments.length === 0 ? (
                  <p className="text-sm text-slate-500">{billing.noPayments}</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {payments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between border-b pb-2">
                        <div>
                          <p className="font-medium text-slate-900">{p.purpose}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(p.createdAt).toLocaleString()}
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
                <CardTitle>{billing.invoicesTitle}</CardTitle>
              </CardHeader>
              <CardContent>
                {invoices.length === 0 ? (
                  <p className="text-sm text-slate-500">{billing.noInvoices}</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {invoices.map((inv) => (
                      <li key={inv.id} className="flex items-center justify-between border-b pb-2">
                        <div>
                          <p className="font-medium text-slate-900">{inv.invoiceNumber}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(inv.issuedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">${(inv.amountCents / 100).toFixed(2)}</p>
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
  );
}
