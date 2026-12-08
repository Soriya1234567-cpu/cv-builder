import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import type {
  GatewayCheckoutInput,
  GatewayCheckoutResult,
  PaymentGatewayAdapter,
} from './payment-gateway.interface.js';

const DEFAULT_BAKONG_API_URL = 'https://api-bakong.nbc.gov.kh/v1';
const DEFAULT_BAKONG_ACCOUNT_ID = 'soriya_mut@bkrt';
const DEFAULT_MERCHANT_NAME = 'Soriya Mut';
const DEFAULT_MERCHANT_CITY = 'Phnom Penh';
const BAKONG_CHECK_TIMEOUT_MS = 5_000;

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

/** Computes lowercase MD5 digest of a KHQR string for Bakong Open API lookup. */
export function computeKhqrMd5(qrString: string): string {
  return createHash('md5').update(qrString).digest('hex');
}

/** Computes an HMAC-SHA256 webhook signature header value (`sha256=<hex>`). */
export function computeKhqrWebhookSignature(rawBody: string, secret: string): string {
  const digest = createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${digest}`;
}

export interface BakongTransactionCheckResult {
  checked: boolean;
  found: boolean;
  hash?: string;
  amount?: number;
  currency?: string;
  acknowledgedDateMs?: number;
}

interface BakongApiResponseBody {
  responseCode?: number;
  responseMessage?: string;
  errorCode?: number | null;
  data?: {
    hash?: string;
    fromAccountId?: string;
    toAccountId?: string;
    currency?: string;
    amount?: string | number;
    acknowledgedDateMs?: number;
  } | null;
}

type FetchLike = typeof fetch;

@Injectable()
export class KhqrGatewayAdapter implements PaymentGatewayAdapter {
  readonly provider = PaymentProvider.KHQR;
  private readonly logger = new Logger(KhqrGatewayAdapter.name);
  private fetchImpl: FetchLike = globalThis.fetch;

  /** Test hook to mock HTTP calls to Bakong Open API without network access. */
  setFetchForTests(fn: FetchLike): void {
    this.fetchImpl = fn;
  }

  private resolveAccountId(): string {
    const bakongId = process.env.BAKONG_ACCOUNT_ID?.trim();
    if (bakongId) return bakongId;

    const khqrId = process.env.KHQR_MERCHANT_ID?.trim();
    if (khqrId && khqrId !== 'cvbuilder@sandbox') return khqrId;

    return DEFAULT_BAKONG_ACCOUNT_ID;
  }

  private resolveMerchantName(): string {
    const name = process.env.BAKONG_MERCHANT_NAME?.trim() || DEFAULT_MERCHANT_NAME;
    return name.slice(0, 25);
  }

  private resolveMerchantCity(): string {
    const city = process.env.BAKONG_MERCHANT_CITY?.trim() || DEFAULT_MERCHANT_CITY;
    return city.slice(0, 15);
  }

  async createCheckout(input: GatewayCheckoutInput): Promise<GatewayCheckoutResult> {
    const accountId = this.resolveAccountId();
    const merchantName = this.resolveMerchantName();
    const merchantCity = this.resolveMerchantCity();
    const providerTxnId = `khqr_${Date.now()}_${randomBytes(4).toString('hex')}`;
    const currencyUpper = input.currency.toUpperCase();
    const isKhr = currencyUpper === 'KHR';
    const currencyNumeric = isKhr ? '116' : '840';
    // Bakong KHQR mandates integer amount for KHR and 2 decimals for USD
    const amountFormatted = isKhr
      ? String(Math.round(input.amountCents))
      : (input.amountCents / 100).toFixed(2);

    const createdMs = Date.now();
    const expiresMs = Math.max(createdMs + 60_000, input.expiresAt.getTime());

    const merchantInfo = tlv('00', accountId);
    const additionalData = tlv('01', providerTxnId.slice(0, 25));
    const timestamps = `${tlv('00', String(createdMs))}${tlv('01', String(expiresMs))}`;

    const body = [
      tlv('00', '01'),
      tlv('01', '12'),
      tlv('29', merchantInfo),
      tlv('52', '5999'),
      tlv('53', currencyNumeric),
      tlv('54', amountFormatted),
      tlv('58', 'KH'),
      tlv('59', merchantName),
      tlv('60', merchantCity),
      tlv('62', additionalData),
      tlv('99', timestamps),
    ].join('');

    const payloadBase = `${body}6304`;
    const qrString = `${payloadBase}${computeEmvCrc16(payloadBase)}`;
    const md5 = computeKhqrMd5(qrString);

    return {
      providerTxnId,
      qrString,
      expiresAt: input.expiresAt,
      metadata: {
        mode: process.env.BAKONG_API_TOKEN?.trim()
          ? 'bakong-live'
          : process.env.KHQR_API_KEY?.trim()
            ? 'live'
            : 'sandbox',
        merchantId: accountId,
        merchantName,
        md5,
      },
    };
  }

  async checkTransactionByMd5(md5: string): Promise<BakongTransactionCheckResult> {
    const token = process.env.BAKONG_API_TOKEN?.trim();
    if (!token) {
      return { checked: false, found: false };
    }

    const baseUrl = (process.env.BAKONG_API_URL?.trim() || DEFAULT_BAKONG_API_URL).replace(/\/+$/, '');
    try {
      const response = await this.fetchImpl(`${baseUrl}/check_transaction_by_md5`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ md5 }),
        signal: AbortSignal.timeout(BAKONG_CHECK_TIMEOUT_MS),
      });

      if (!response.ok) {
        this.logger.warn(`Bakong check_transaction_by_md5 HTTP ${response.status}`);
        return { checked: true, found: false };
      }

      const payload = (await response.json()) as BakongApiResponseBody;
      if (payload.responseCode === 0 && payload.data) {
        const parsedAmount = Number(payload.data.amount);
        return {
          checked: true,
          found: true,
          hash: payload.data.hash,
          amount: Number.isFinite(parsedAmount) ? parsedAmount : undefined,
          currency: payload.data.currency?.toUpperCase(),
          acknowledgedDateMs: payload.data.acknowledgedDateMs,
        };
      }

      return { checked: true, found: false };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Bakong check_transaction_by_md5 request error: ${msg}`);
      return { checked: false, found: false };
    }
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
