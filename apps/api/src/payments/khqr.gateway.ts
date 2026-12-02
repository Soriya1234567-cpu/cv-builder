import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import type {
  GatewayCheckoutInput,
  GatewayCheckoutResult,
  PaymentGatewayAdapter,
} from './payment-gateway.interface.js';

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/** Computes EMVCo CRC-16/CCITT-FALSE checksum for Bakong KHQR strings. */
export function computeEmvCrc16(payloadWithoutCrc: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadWithoutCrc.length; i += 1) {
    crc ^= payloadWithoutCrc.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Computes an HMAC-SHA256 webhook signature header value (`sha256=<hex>`). */
export function computeKhqrWebhookSignature(rawBody: string, secret: string): string {
  const digest = createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${digest}`;
}

@Injectable()
export class KhqrGatewayAdapter implements PaymentGatewayAdapter {
  readonly provider = PaymentProvider.KHQR;

  async createCheckout(input: GatewayCheckoutInput): Promise<GatewayCheckoutResult> {
    const merchantId = process.env.KHQR_MERCHANT_ID?.trim() || 'cvbuilder@sandbox';
    const providerTxnId = `khqr_${Date.now()}_${randomBytes(4).toString('hex')}`;
    const amountDecimal = (input.amountCents / 100).toFixed(2);
    const currencyNumeric = input.currency.toUpperCase() === 'KHR' ? '116' : '840';

    const merchantInfo = tlv('00', merchantId);
    const body = [
      tlv('00', '01'),
      tlv('01', '12'),
      tlv('29', merchantInfo),
      tlv('52', '5999'),
      tlv('53', currencyNumeric),
      tlv('54', amountDecimal),
      tlv('58', 'KH'),
      tlv('59', 'CV Builder KH'),
      tlv('60', 'Phnom Penh'),
      tlv('62', tlv('01', providerTxnId.slice(0, 24))),
    ].join('');

    const payloadBase = `${body}6304`;
    const qrString = `${payloadBase}${computeEmvCrc16(payloadBase)}`;

    return {
      providerTxnId,
      qrString,
      expiresAt: input.expiresAt,
      metadata: {
        mode: process.env.KHQR_API_KEY ? 'live' : 'sandbox',
        merchantId,
      },
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader?: string): boolean {
    const configuredSecret = process.env.KHQR_WEBHOOK_SECRET?.trim() ?? '';
    const isProd = process.env.NODE_ENV === 'production';

    if (isProd && !configuredSecret) {
      return false;
    }

    const secret = configuredSecret || 'sandbox-khqr-secret';
    if (!signatureHeader) {
      return false;
    }

    const expected = computeKhqrWebhookSignature(rawBody, secret);
    const a = Buffer.from(signatureHeader.trim());
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
