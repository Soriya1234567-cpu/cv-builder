import type { PaymentProvider } from '@prisma/client';

export interface GatewayCheckoutInput {
  paymentId: string;
  amountCents: number;
  currency: string;
  purpose: string;
  description: string;
  expiresAt: Date;
}

export interface GatewayCheckoutResult {
  providerTxnId: string;
  qrString: string;
  expiresAt: Date;
  metadata?: Record<string, unknown>;
}

/** Provider-agnostic payment gateway contract for KHQR and future international gateways. */
export interface PaymentGatewayAdapter {
  readonly provider: PaymentProvider;
  createCheckout(input: GatewayCheckoutInput): Promise<GatewayCheckoutResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader?: string): boolean;
}
