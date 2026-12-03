'use client';

import * as React from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, RefreshCw, X, XCircle } from 'lucide-react';
import type { KhqrCheckoutResponse, PaymentStatusValue } from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { paymentsApi } from '@/lib/api-client';

interface KhqrCheckoutModalProps {
  checkout: KhqrCheckoutResponse | null;
  onClose: () => void;
  onPaid: () => void;
}

/** Modal displaying scannable KHQR code, polling payment status, and sandbox test controls. */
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

  React.useEffect(() => {
    if (!checkout) return;
    setStatus(checkout.status);
    setCopied(false);
    let cancelled = false;
    QRCode.toDataURL(checkout.qrString, { width: 220, margin: 1 })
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

  const refreshStatus = React.useCallback(async () => {
    if (!checkout) return;
    try {
      const res = await paymentsApi.getPayment(checkout.paymentId);
      setStatus(res.payment.status);
      if (res.payment.status === 'PAID') {
        onPaid();
      }
    } catch {
      // Keep polling silently on transient errors.
    }
  }, [checkout, onPaid]);

  React.useEffect(() => {
    if (!checkout || status !== 'PENDING') return;
    const timer = setInterval(() => {
      void refreshStatus();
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

  const amountFormatted = `$${(checkout.amountCents / 100).toFixed(2)} ${checkout.currency}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="khqr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <Card className="w-full max-w-md">
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
          <div>
            <CardTitle id="khqr-modal-title">{billing.modalTitle}</CardTitle>
            <CardDescription>{billing.modalSubtitle}</CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={billing.closeModal}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
            <span className="text-lg font-bold text-slate-900">{amountFormatted}</span>
            <Badge
              variant={
                status === 'PAID' ? 'default' : status === 'PENDING' ? 'secondary' : 'warning'
              }
            >
              {status}
            </Badge>
          </div>

          {status === 'PAID' ? (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{billing.paidSuccess}</span>
            </div>
          ) : status === 'FAILED' || status === 'EXPIRED' ? (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{status === 'EXPIRED' ? billing.expiredMessage : billing.failedMessage}</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="KHQR payment QR code"
                  className="h-52 w-52 rounded-lg border border-slate-200 bg-white p-2"
                />
              )}
              <p className="text-xs text-slate-600">{billing.scanPrompt}</p>
              <p className="text-xs text-slate-500">
                {billing.expiresAtLabel}: {new Date(checkout.expiresAt).toLocaleTimeString()}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy()}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copied ? billing.copiedPayload : billing.copyPayload}</span>
            </Button>
            {status === 'PENDING' && (
              <Button type="button" variant="outline" size="sm" onClick={() => void refreshStatus()}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{billing.refreshStatus}</span>
              </Button>
            )}
          </div>

          {status === 'PENDING' && (
            <div className="space-y-2 rounded-lg border border-dashed border-slate-300 p-3">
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

          <Button type="button" variant="secondary" className="w-full" onClick={onClose}>
            {billing.closeModal}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
