export type PaymentProviderValue = 'KHQR' | 'MANUAL' | 'STRIPE';

export type PaymentStatusValue = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'EXPIRED';

export type PaymentPurposeValue = 'SUBSCRIPTION' | 'TEMPLATE_PURCHASE' | 'EXPORT_PURCHASE';

export type SubscriptionStatusValue = 'ACTIVE' | 'CANCELED' | 'EXPIRED' | 'PAST_DUE';

export type InvoiceStatusValue = 'ISSUED' | 'PAID' | 'VOID';

export type BillingPlanCode = 'pro-monthly' | 'pro-yearly' | 'starter-10';

export interface BillingPlanSummary {
  planCode: BillingPlanCode;
  name: string;
  amountCents: number;
  currency: 'USD';
  interval: 'month' | 'year';
  cvLimit?: number;
}

export interface CreateCheckoutRequest {
  purpose: PaymentPurposeValue;
  provider?: PaymentProviderValue;
  templateId?: string;
  templateSlug?: string;
  resumeId?: string;
  planCode?: BillingPlanCode;
  idempotencyKey?: string;
}

export interface KhqrCheckoutResponse {
  paymentId: string;
  provider: PaymentProviderValue;
  purpose: PaymentPurposeValue;
  status: PaymentStatusValue;
  amountCents: number;
  currency: string;
  qrString: string;
  khqrPayload: string;
  expiresAt: string;
  providerTxnId: string | null;
}

export interface PaymentSummary {
  id: string;
  provider: PaymentProviderValue;
  providerTxnId: string | null;
  purpose: PaymentPurposeValue;
  status: PaymentStatusValue;
  amountCents: number;
  currency: string;
  templateId: string | null;
  resumeId: string | null;
  subscriptionId: string | null;
  qrString: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface InvoiceSummary {
  id: string;
  paymentId: string;
  invoiceNumber: string;
  amountCents: number;
  currency: string;
  status: InvoiceStatusValue;
  issuedAt: string;
}

export interface SubscriptionSummary {
  id: string;
  planCode: string;
  status: SubscriptionStatusValue;
  provider: PaymentProviderValue;
  cvLimit?: number;
  cvUsed?: number;
  cvRemaining?: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  canceledAt: string | null;
}

export interface SubscriptionCvQuota {
  limit: number;
  used: number;
  remaining: number;
}

export interface BillingEntitlementsResponse {
  hasActiveSubscription: boolean;
  activeSubscription: SubscriptionSummary | null;
  cvQuota?: SubscriptionCvQuota | null;
  exportPriceKhr?: number;
  subscriptionPriceCents?: number;
  unlockedTemplateIds: string[];
  unlockedTemplateSlugs: string[];
  unlockedResumeIds: string[];
}

export interface ListBillingHistoryResponse {
  payments: PaymentSummary[];
  invoices: InvoiceSummary[];
}

export interface ListBillingPlansResponse {
  plans: BillingPlanSummary[];
}

export interface KhqrWebhookPayload {
  eventId?: string;
  providerTxnId?: string;
  paymentId?: string;
  status: 'PAID' | 'FAILED' | 'EXPIRED';
  amountCents?: number;
  paidAt?: string;
}

export interface KhqrWebhookAckResponse {
  received: boolean;
  duplicate: boolean;
  paymentId: string;
  status: PaymentStatusValue;
}
