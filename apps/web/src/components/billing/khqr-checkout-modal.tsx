'use client';

import * as React from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, QrCode, RefreshCw, X, XCircle } from 'lucide-react';
import type { KhqrCheckoutResponse, PaymentStatusValue } from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { paymentsApi } from '@/lib/api-client';
import { formatPaymentAmount } from '@/lib/format-money';

interface KhqrCheckoutModalProps {
  checkout: KhqrCheckoutResponse | null;
  onClose: () => void;
  onPaid: () => void;
}

const SHOW_SANDBOX_CONTROLS = process.env.NODE_ENV !== 'production';

/** Modal displaying Bakong KHQR payment card, automatic status polling, and manual verification check. */
export function KhqrCheckoutModal({
  checkout,
  onClose,
  onPaid,
}: KhqrCheckoutModalProps): React.JSX.Element | null {
  const { messages } = useI18n();
  const { billing } = messages;

  const [status, setStatus] = React.useState<PaymentStatusValue>(checkout?.status ?? 'PENDING');
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [checkNotice, setCheckNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!checkout) return;
    setStatus(checkout.status);
    setCopied(false);
    setCheckNotice(null);
    let cancelled = false;
    QRCode.toDataURL(checkout.qrString, { width: 230, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [checkout]);

  const refreshStatus = React.useCallback(
    async (manual = false) => {
      if (!checkout) return;
      if (manual) {
        setChecking(true);
        setCheckNotice(null);
      }
      try {
        const res = await paymentsApi.getPayment(checkout.paymentId);
        setStatus(res.payment.status);
        if (res.payment.status === 'PAID') {
          setCheckNotice(null);
          onPaid();
        } else if (manual && res.payment.status === 'PENDING') {
          setCheckNotice(billing.pendingCheckHint);
        }
      } catch {
        if (manual) {
          setCheckNotice(billing.pendingCheckHint);
        }
      } finally {
        if (manual) setChecking(false);
      }
    },
    [billing.pendingCheckHint, checkout, onPaid],
  );

  React.useEffect(() => {
    if (!checkout || status !== 'PENDING') return;
    const timer = setInterval(() => {
      void refreshStatus(false);
    }, 2500);
    return () => clearInterval(timer);
  }, [checkout, status, refreshStatus]);

  React.useEffect(() => {
    if (!checkout) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkout, onClose]);

  if (!checkout) return null;

  async function handleCopy(): Promise<void> {
    if (!checkout) return;
    await navigator.clipboard.writeText(checkout.qrString).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSandboxConfirm(nextStatus: 'PAID' | 'FAILED' | 'EXPIRED'): Promise<void> {
    if (!checkout) return;
    setBusy(true);
    try {
      const ack = await paymentsApi.sandboxConfirm(checkout.paymentId, nextStatus);
      setStatus(ack.status);
      if (ack.status === 'PAID') {
        onPaid();
      }
    } finally {
      setBusy(false);
    }
  }

  const amountFormatted = formatPaymentAmount(checkout.amountCents, checkout.currency);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="khqr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs"
    >
      <Card className="w-full max-w-md overflow-hidden rounded-2xl border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#d71920] px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm font-extrabold tracking-widest uppercase">KHQR</span>
            <span className="rounded bg-white/20 px-2 py-0.5 text-[11px] font-medium">
              {billing.recipientLabel}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={billing.closeModal}
            className="h-8 w-8 text-white hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <CardHeader className="pb-3 pt-4">
          <CardTitle id="khqr-modal-title" className="text-lg font-bold text-slate-900">
            {billing.modalTitle}
          </CardTitle>
          <CardDescription className="text-xs text-slate-600">{billing.modalSubtitle}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pb-6">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {checkout.purpose === 'SUBSCRIPTION' ? billing.bundleBadge : billing.oneTimeLabel}
              </p>
              <span className="text-xl font-extrabold text-slate-900">{amountFormatted}</span>
            </div>
            <Badge
              variant={
                status === 'PAID' ? 'default' : status === 'PENDING' ? 'secondary' : 'warning'
              }
            >
              {status}
            </Badge>
          </div>

          {status === 'PAID' ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{billing.paidSuccess}</span>
            </div>
          ) : status === 'FAILED' || status === 'EXPIRED' ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{status === 'EXPIRED' ? billing.expiredMessage : billing.failedMessage}</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Bakong KHQR payment QR code"
                  className="h-52 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
                />
              )}
              <p className="text-center text-xs font-medium text-slate-700">{billing.scanPrompt}</p>
              <p className="text-xs text-slate-500">
                {billing.expiresAtLabel}: {new Date(checkout.expiresAt).toLocaleTimeString()}
              </p>
            </div>
          )}

          {checkNotice && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {checkNotice}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy()} className="flex-1">
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copied ? billing.copiedPayload : billing.copyPayload}</span>
            </Button>
            {status === 'PENDING' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={checking}
                onClick={() => void refreshStatus(true)}
                className="flex-1"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{checking ? billing.checkingStatus : billing.refreshStatus}</span>
              </Button>
            )}
          </div>

          {SHOW_SANDBOX_CONTROLS && status === 'PENDING' && (
            <div className="space-y-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-600">{billing.sandboxTitle}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleSandboxConfirm('PAID')}
                >
                  {billing.simulatePaid}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleSandboxConfirm('FAILED')}
                >
                  {billing.simulateFailed}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleSandboxConfirm('EXPIRED')}
                >
                  {billing.simulateExpired}
                </Button>
              </div>
            </div>
          )}

          <Button type="button" variant="secondary" className="w-full rounded-xl" onClick={onClose}>
            {billing.closeModal}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
