import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  InvoiceStatus,
  PaymentProvider,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
  SubscriptionStatus,
  type Invoice,
  type Payment,
} from '@prisma/client';
import type {
  BillingPlanCode,
  BillingPlanSummary,
  InvoiceSummary,
  KhqrCheckoutResponse,
  KhqrWebhookAckResponse,
  ListBillingHistoryResponse,
  PaymentSummary,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { generateOpaqueToken } from '../common/crypto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import {
  DEFAULT_SUBSCRIPTION_CV_LIMIT,
  SINGLE_CV_UNLOCK_PRICE_KHR,
  SUBSCRIPTION_PRICE_USD_CENTS,
} from './entitlements.service.js';
import { computeKhqrMd5, KhqrGatewayAdapter } from './khqr.gateway.js';
import type { CreateCheckoutDto, KhqrWebhookDto } from './payments.schemas.js';

const CHECKOUT_TTL_MS = 15 * 60 * 1000;
const DEFAULT_PREMIUM_TEMPLATE_CENTS = 299;

export const BILLING_PLANS: Record<BillingPlanCode, BillingPlanSummary> = {
  'pro-monthly': {
    planCode: 'pro-monthly',
    name: '10-CV Bundle ($3 / 10 CVs)',
    amountCents: SUBSCRIPTION_PRICE_USD_CENTS,
    currency: 'USD',
    interval: 'month',
    cvLimit: DEFAULT_SUBSCRIPTION_CV_LIMIT,
  },
  'starter-10': {
    planCode: 'starter-10',
    name: '10-CV Bundle ($3 / 10 CVs)',
    amountCents: SUBSCRIPTION_PRICE_USD_CENTS,
    currency: 'USD',
    interval: 'month',
    cvLimit: DEFAULT_SUBSCRIPTION_CV_LIMIT,
  },
  'pro-yearly': {
    planCode: 'pro-yearly',
    name: '10-CV Bundle ($3 / 10 CVs)',
    amountCents: SUBSCRIPTION_PRICE_USD_CENTS,
    currency: 'USD',
    interval: 'year',
    cvLimit: DEFAULT_SUBSCRIPTION_CV_LIMIT,
  },
};

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(KhqrGatewayAdapter) private readonly khqrGateway: KhqrGatewayAdapter,
  ) {}

  getPlans(): BillingPlanSummary[] {
    return [BILLING_PLANS['pro-monthly']];
  }

  private toCheckoutResponse(payment: Payment): KhqrCheckoutResponse {
    const expiresAt = payment.expiresAt ?? new Date(payment.createdAt.getTime() + CHECKOUT_TTL_MS);
    const qrString = payment.khqrPayload ?? '';
    return {
      paymentId: payment.id,
      provider: payment.provider,
      purpose: payment.purpose,
      status: payment.status,
      amountCents: payment.amountCents,
      currency: payment.currency,
      qrString,
      khqrPayload: qrString,
      expiresAt: expiresAt.toISOString(),
      providerTxnId: payment.providerTxnId,
    };
  }

  private toPaymentSummary(payment: Payment): PaymentSummary {
    return {
      id: payment.id,
      provider: payment.provider,
      providerTxnId: payment.providerTxnId,
      purpose: payment.purpose,
      status: payment.status,
      amountCents: payment.amountCents,
      currency: payment.currency,
      templateId: payment.templateId,
      resumeId: payment.resumeId,
      subscriptionId: payment.subscriptionId,
      qrString: payment.khqrPayload,
      expiresAt: payment.expiresAt?.toISOString() ?? null,
      paidAt: payment.paidAt?.toISOString() ?? null,
      createdAt: payment.createdAt.toISOString(),
    };
  }

  private toInvoiceSummary(invoice: Invoice): InvoiceSummary {
    return {
      id: invoice.id,
      paymentId: invoice.paymentId,
      invoiceNumber: invoice.invoiceNumber,
      amountCents: invoice.amountCents,
      currency: invoice.currency,
      status: invoice.status,
      issuedAt: invoice.issuedAt.toISOString(),
    };
  }

  async createCheckout(
    userId: string,
    dto: CreateCheckoutDto,
    meta: RequestMeta,
  ): Promise<KhqrCheckoutResponse> {
    if (dto.provider && dto.provider !== PaymentProvider.KHQR) {
      throw new CodedHttpException(
        HttpStatus.NOT_IMPLEMENTED,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        `Payment provider ${dto.provider} is not configured yet; use KHQR`,
      );
    }

    if (dto.idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        if (existing.userId !== userId) {
          throw new CodedHttpException(
            HttpStatus.CONFLICT,
            'IDEMPOTENCY_KEY_CONFLICT',
            'Idempotency key belongs to another request',
          );
        }
        return this.toCheckoutResponse(existing);
      }
    }

    let amountCents = 0;
    let currency = 'USD';
    let resolvedTemplateId: string | null = null;
    let resolvedResumeId: string | null = null;
    let description = 'CV Builder Checkout';
    const extraMetadata: Record<string, unknown> = {};

    if (dto.purpose === PaymentPurpose.SUBSCRIPTION) {
      const plan = BILLING_PLANS[dto.planCode ?? 'pro-monthly'];
      amountCents = plan.amountCents;
      currency = plan.currency;
      description = plan.name;
      extraMetadata.planCode = plan.planCode;
      extraMetadata.cvLimit = plan.cvLimit ?? DEFAULT_SUBSCRIPTION_CV_LIMIT;
    } else if (dto.purpose === PaymentPurpose.TEMPLATE_PURCHASE) {
      const template = await this.prisma.template.findFirst({
        where: {
          isPublished: true,
          ...(dto.templateId ? { id: dto.templateId } : { slug: dto.templateSlug }),
        },
      });
      if (!template) {
        throw new CodedHttpException(HttpStatus.NOT_FOUND, 'TEMPLATE_NOT_FOUND', 'Template not found');
      }
      if (!template.isPremium) {
        throw new CodedHttpException(
          HttpStatus.BAD_REQUEST,
          'TEMPLATE_IS_FREE',
          'Selected template is free and does not require payment',
        );
      }
      resolvedTemplateId = template.id;
      amountCents = template.priceCents > 0 ? template.priceCents : DEFAULT_PREMIUM_TEMPLATE_CENTS;
      currency = 'USD';
      description = `Unlock ${template.nameEn}`;
      extraMetadata.templateSlug = template.slug;
    } else {
      const resume = await this.prisma.resume.findFirst({
        where: { id: dto.resumeId, userId },
      });
      if (!resume) {
        throw new CodedHttpException(HttpStatus.NOT_FOUND, 'RESUME_NOT_FOUND', 'Resume not found');
      }
      if (resume.unlockedAt) {
        throw new CodedHttpException(
          HttpStatus.CONFLICT,
          'RESUME_ALREADY_UNLOCKED',
          'This resume is already unlocked for clean export',
        );
      }
      resolvedResumeId = resume.id;
      amountCents = SINGLE_CV_UNLOCK_PRICE_KHR;
      currency = 'KHR';
      description = `Remove Watermark (${resume.title})`;
    }

    const expiresAt = new Date(Date.now() + CHECKOUT_TTL_MS);
    const provisionalId = `pay_${generateOpaqueToken(8)}`;
    const gatewayResult = await this.khqrGateway.createCheckout({
      paymentId: provisionalId,
      amountCents,
      currency,
      purpose: dto.purpose,
      description,
      expiresAt,
    });

    const created = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          userId,
          templateId: resolvedTemplateId,
          resumeId: resolvedResumeId,
          provider: PaymentProvider.KHQR,
          providerTxnId: gatewayResult.providerTxnId,
          idempotencyKey: dto.idempotencyKey ?? null,
          amountCents,
          currency,
          status: PaymentStatus.PENDING,
          purpose: dto.purpose,
          khqrPayload: gatewayResult.qrString,
          expiresAt: gatewayResult.expiresAt,
          metadata: {
            ...extraMetadata,
            ...(gatewayResult.metadata ?? {}),
          } as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'PAYMENT_CHECKOUT_CREATED',
          entityType: 'Payment',
          entityId: payment.id,
          metadata: {
            purpose: payment.purpose,
            amountCents: payment.amountCents,
            currency: payment.currency,
            providerTxnId: payment.providerTxnId,
          },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return payment;
    });

    return this.toCheckoutResponse(created);
  }

  async getPaymentStatus(
    userId: string,
    paymentId: string,
    meta: RequestMeta = {},
  ): Promise<PaymentSummary> {
    let payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, userId },
    });
    if (!payment) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'PAYMENT_NOT_FOUND', 'Payment not found');
    }

    if (
      payment.status === PaymentStatus.PENDING &&
      payment.expiresAt &&
      payment.expiresAt <= new Date()
    ) {
      payment = await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.EXPIRED },
      });
    }

    if (
      payment.status === PaymentStatus.PENDING &&
      payment.khqrPayload &&
      process.env.BAKONG_API_TOKEN?.trim()
    ) {
      const metaObj =
        payment.metadata && typeof payment.metadata === 'object'
          ? (payment.metadata as Record<string, unknown>)
          : {};
      const md5 =
        typeof metaObj.md5 === 'string' && metaObj.md5
          ? metaObj.md5
          : computeKhqrMd5(payment.khqrPayload);

      const check = await this.khqrGateway.checkTransactionByMd5(md5);
      if (check.found && check.amount !== undefined) {
        const expectedCurrency = payment.currency.toUpperCase();
        const expectedMajor =
          expectedCurrency === 'KHR' ? payment.amountCents : payment.amountCents / 100;
        const currencyMatches = !check.currency || check.currency === expectedCurrency;
        const amountMatches = Math.abs(check.amount - expectedMajor) < 0.005;

        if (currencyMatches && amountMatches) {
          await this.applyPaymentTransition(
            {
              paymentId: payment.id,
              providerTxnId: payment.providerTxnId ?? undefined,
              status: 'PAID',
              amountCents: payment.amountCents,
              eventId: check.hash ?? md5,
              paidAt: check.acknowledgedDateMs
                ? new Date(check.acknowledgedDateMs).toISOString()
                : undefined,
            },
            meta,
          );
          const refreshed = await this.prisma.payment.findFirst({
            where: { id: payment.id, userId },
          });
          if (refreshed) {
            payment = refreshed;
          }
        }
      }
    }

    return this.toPaymentSummary(payment);
  }

  async getBillingHistory(userId: string): Promise<ListBillingHistoryResponse> {
    const [payments, invoices] = await Promise.all([
      this.prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.invoice.findMany({
        where: { userId },
        orderBy: { issuedAt: 'desc' },
        take: 50,
      }),
    ]);

    return {
      payments: payments.map((p) => this.toPaymentSummary(p)),
      invoices: invoices.map((inv) => this.toInvoiceSummary(inv)),
    };
  }

  async handleKhqrWebhook(
    payload: KhqrWebhookDto,
    rawBody: string,
    signatureHeader: string | undefined,
    meta: RequestMeta,
  ): Promise<KhqrWebhookAckResponse> {
    if (!this.khqrGateway.verifyWebhookSignature(rawBody, signatureHeader)) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_WEBHOOK_SIGNATURE',
        'Invalid KHQR webhook signature',
      );
    }

    return this.applyPaymentTransition(payload, meta);
  }

  async simulateSandboxConfirm(
    userId: string,
    paymentId: string,
    status: 'PAID' | 'FAILED' | 'EXPIRED',
    meta: RequestMeta,
  ): Promise<KhqrWebhookAckResponse> {
    if (
      process.env.NODE_ENV === 'production' ||
      Boolean(process.env.KHQR_API_KEY?.trim()) ||
      Boolean(process.env.BAKONG_API_TOKEN?.trim())
    ) {
      throw new CodedHttpException(
        HttpStatus.FORBIDDEN,
        'SANDBOX_CONFIRM_DISABLED',
        'Sandbox confirmation is disabled when live Bakong/KHQR credentials or production mode are active',
      );
    }

    const owned = await this.prisma.payment.findFirst({
      where: { id: paymentId, userId },
    });
    if (!owned) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'PAYMENT_NOT_FOUND', 'Payment not found');
    }

    return this.applyPaymentTransition(
      {
        paymentId: owned.id,
        providerTxnId: owned.providerTxnId ?? undefined,
        status,
        amountCents: owned.amountCents,
      },
      meta,
    );
  }

  private async applyPaymentTransition(
    payload: KhqrWebhookDto,
    meta: RequestMeta,
  ): Promise<KhqrWebhookAckResponse> {
    const payment = await this.prisma.payment.findFirst({
      where: payload.providerTxnId
        ? { providerTxnId: payload.providerTxnId }
        : { id: payload.paymentId },
    });

    if (!payment) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'PAYMENT_NOT_FOUND', 'Payment not found');
    }

    if (payload.amountCents !== undefined && payload.amountCents !== payment.amountCents) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'PAYMENT_AMOUNT_MISMATCH',
        'Webhook amount does not match checkout amount',
      );
    }

    // Idempotent handling: already settled payments return duplicate: true without side effects.
    if (payment.status !== PaymentStatus.PENDING) {
      return {
        received: true,
        duplicate: true,
        paymentId: payment.id,
        status: payment.status,
      };
    }

    const now = new Date();
    const isExpired = Boolean(payment.expiresAt && payment.expiresAt <= now);
    const effectiveStatus: PaymentStatus =
      payload.status === 'PAID' && isExpired
        ? PaymentStatus.EXPIRED
        : (payload.status as PaymentStatus);

    if (effectiveStatus !== PaymentStatus.PAID) {
      const failedOrExpired = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.payment.update({
          where: { id: payment.id },
          data: { status: effectiveStatus },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: payment.userId,
            action: `PAYMENT_${effectiveStatus}`,
            entityType: 'Payment',
            entityId: payment.id,
            metadata: { eventId: payload.eventId ?? null },
            ipAddress: meta.ipAddress ?? null,
            userAgent: meta.userAgent ?? null,
          },
        });
        return updated;
      });

      return {
        received: true,
        duplicate: false,
        paymentId: failedOrExpired.id,
        status: failedOrExpired.status,
      };
    }

    const paidAt = payload.paidAt ? new Date(payload.paidAt) : now;
    const paidPayment = await this.prisma.$transaction(async (tx) => {
      let subscriptionId = payment.subscriptionId;

      if (payment.purpose === PaymentPurpose.SUBSCRIPTION && !subscriptionId) {
        const metadata =
          payment.metadata && typeof payment.metadata === 'object'
            ? (payment.metadata as Record<string, unknown>)
            : {};
        const planCode =
          metadata.planCode === 'pro-yearly'
            ? 'pro-yearly'
            : metadata.planCode === 'starter-10'
              ? 'starter-10'
              : 'pro-monthly';
        const periodDays = planCode === 'pro-yearly' ? 365 : 30;
        const periodEnd = new Date(paidAt.getTime() + periodDays * 24 * 60 * 60 * 1000);
        const cvLimit =
          typeof metadata.cvLimit === 'number' && metadata.cvLimit > 0
            ? metadata.cvLimit
            : DEFAULT_SUBSCRIPTION_CV_LIMIT;

        const sub = await tx.subscription.create({
          data: {
            userId: payment.userId,
            planCode,
            status: SubscriptionStatus.ACTIVE,
            provider: payment.provider,
            externalRef: payment.providerTxnId,
            cvLimit,
            cvUsed: 0,
            currentPeriodStart: paidAt,
            currentPeriodEnd: periodEnd,
          },
        });
        subscriptionId = sub.id;
      }

      if (payment.purpose === PaymentPurpose.EXPORT_PURCHASE && payment.resumeId) {
        if (tx.resume?.updateMany) {
          await tx.resume.updateMany({
            where: { id: payment.resumeId, unlockedAt: null },
            data: { unlockedAt: paidAt },
          });
        }
      }

      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.PAID,
          paidAt,
          subscriptionId,
        },
      });

      const existingInvoice = await tx.invoice.findUnique({
        where: { paymentId: payment.id },
      });
      if (!existingInvoice) {
        await tx.invoice.create({
          data: {
            userId: payment.userId,
            paymentId: payment.id,
            invoiceNumber: `INV-${paidAt.getUTCFullYear()}-${payment.id.slice(-6).toUpperCase()}-${generateOpaqueToken(2).toUpperCase()}`,
            amountCents: payment.amountCents,
            currency: payment.currency,
            status: InvoiceStatus.PAID,
            issuedAt: paidAt,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorUserId: payment.userId,
          action: 'PAYMENT_PAID',
          entityType: 'Payment',
          entityId: payment.id,
          metadata: {
            purpose: payment.purpose,
            subscriptionId,
            resumeId: payment.resumeId ?? null,
            eventId: payload.eventId ?? null,
          },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return updated;
    });

    return {
      received: true,
      duplicate: false,
      paymentId: paidPayment.id,
      status: paidPayment.status,
    };
  }
}
