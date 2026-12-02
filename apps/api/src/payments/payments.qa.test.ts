import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PaymentProvider, PaymentPurpose, PaymentStatus } from '@prisma/client';
import { createEmptyResumeDocument, DEFAULT_RESUME_THEME_CONFIG } from '@cv-builder/resume-schema';
import { CodedHttpException } from '../common/api-exception.js';
import { ExportsService } from '../exports/exports.service.js';
import { EntitlementsService } from './entitlements.service.js';
import { computeKhqrWebhookSignature, KhqrGatewayAdapter } from './khqr.gateway.js';
import { createCheckoutSchema, khqrWebhookSchema } from './payments.schemas.js';
import { PaymentsService } from './payments.service.js';

describe('Sprint 9-10 Payments, KHQR Security & Export Gating QA', () => {
  function createHarness() {
    const state = {
      payments: [] as Array<Record<string, unknown>>,
      invoices: [] as Array<Record<string, unknown>>,
      subscriptions: [] as Array<Record<string, unknown>>,
      downloads: [] as Array<Record<string, unknown>>,
      freeTemplate: {
        id: 'tpl_free',
        slug: 'classic-clean',
        nameEn: 'Classic Clean',
        isPremium: false,
        priceCents: 0,
        isPublished: true,
        versions: [{ id: 'tv_free', engineKey: 'classic-clean' }],
      },
      proTemplate: {
        id: 'tpl_pro',
        slug: 'corporate-navy',
        nameEn: 'Corporate Navy',
        isPremium: true,
        priceCents: 499,
        isPublished: true,
        versions: [{ id: 'tv_pro', engineKey: 'corporate-navy' }],
      },
      resume: {
        id: 'res_qa',
        userId: 'user_1',
        title: 'QA Resume',
        locale: 'en',
        templateVersionId: 'tv_pro',
        themeConfig: DEFAULT_RESUME_THEME_CONFIG,
        template: { id: 'tpl_pro', slug: 'corporate-navy', isPremium: true },
        templateVersion: { engineKey: 'corporate-navy' },
        versions: [{ id: 'ver_1', contentJson: createEmptyResumeDocument('en'), themeConfig: DEFAULT_RESUME_THEME_CONFIG }],
      },
    };

    const tx = {
      payment: {
        findUnique: async ({ where }: { where: { idempotencyKey?: string } }) =>
          state.payments.find((p) => p.idempotencyKey === where.idempotencyKey) ?? null,
        findFirst: async ({ where }: { where: { id?: string; providerTxnId?: string; userId?: string } }) =>
          state.payments.find((p) => {
            if (where.providerTxnId && p.providerTxnId !== where.providerTxnId) return false;
            if (where.id && p.id !== where.id) return false;
            if (where.userId && p.userId !== where.userId) return false;
            return true;
          }) ?? null,
        findMany: async ({ where }: { where: { userId: string; status?: string } }) =>
          state.payments
            .filter((p) => p.userId === where.userId && (!where.status || p.status === where.status))
            .map((p) => ({
              ...p,
              template: p.templateId === state.proTemplate.id ? state.proTemplate : null,
            })),
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `pay_${state.payments.length + 1}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            paidAt: null,
            subscriptionId: null,
            ...data,
          };
          state.payments.push(row);
          return row;
        },
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const row = state.payments.find((p) => p.id === where.id)!;
          Object.assign(row, data);
          return row;
        },
      },
      subscription: {
        findFirst: async () => null,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: `sub_${state.subscriptions.length + 1}`, canceledAt: null, ...data };
          state.subscriptions.push(row);
          return row;
        },
      },
      invoice: {
        findUnique: async ({ where }: { where: { paymentId: string } }) =>
          state.invoices.find((i) => i.paymentId === where.paymentId) ?? null,
        findMany: async () => state.invoices,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: `inv_${state.invoices.length + 1}`, ...data };
          state.invoices.push(row);
          return row;
        },
      },
      template: {
        findFirst: async ({ where }: { where: { slug?: string; id?: string } }) => {
          if (where.slug === 'classic-clean' || where.id === 'tpl_free') return state.freeTemplate;
          if (where.slug === 'corporate-navy' || where.id === 'tpl_pro') return state.proTemplate;
          return null;
        },
      },
      resume: {
        findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
          where.id === state.resume.id && where.userId === state.resume.userId ? state.resume : null,
      },
      download: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `dl_${state.downloads.length + 1}`,
            createdAt: new Date(),
            completedAt: null,
            fileUrl: null,
            fileSizeBytes: null,
            jobId: null,
            errorMessage: null,
            ...data,
          };
          state.downloads.push(row);
          return row;
        },
        findUnique: async ({ where }: { where: { id: string } }) => {
          const d = state.downloads.find((row) => row.id === where.id);
          return d ? { ...d, resume: state.resume, resumeVersion: state.resume.versions[0] } : null;
        },
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const row = state.downloads.find((d) => d.id === where.id)!;
          Object.assign(row, data);
          return row;
        },
      },
      auditLog: {
        create: async () => ({ id: 'audit_qa' }),
      },
    };

    const prisma = {
      ...tx,
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    const gateway = new KhqrGatewayAdapter();
    const payments = new PaymentsService(prisma as never, gateway);
    const entitlements = new EntitlementsService(prisma as never);
    const exportsService = new ExportsService(prisma as never, entitlements);
    exportsService.setPdfRendererForTests(async () => ({
      buffer: Buffer.from('%PDF-1.4\nUnlocked PDF'),
      presetSlug: 'corporate-navy',
    }));

    return { gateway, payments, entitlements, exportsService, state };
  }

  it('rejects unconfigured providers, free template checkouts, and cross-user idempotency key reuse', async () => {
    const { payments } = createHarness();

    await assert.rejects(
      () =>
        payments.createCheckout(
          'user_1',
          { purpose: PaymentPurpose.SUBSCRIPTION, provider: PaymentProvider.STRIPE, planCode: 'pro-monthly' },
          {},
        ),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 501,
    );

    await assert.rejects(
      () =>
        payments.createCheckout(
          'user_1',
          { purpose: PaymentPurpose.TEMPLATE_PURCHASE, templateSlug: 'classic-clean' },
          {},
        ),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'TEMPLATE_IS_FREE',
    );

    await payments.createCheckout(
      'user_1',
      { purpose: PaymentPurpose.EXPORT_PURCHASE, resumeId: 'res_qa', idempotencyKey: 'shared-idem-key-123' },
      {},
    );

    await assert.rejects(
      () =>
        payments.createCheckout(
          'user_2',
          { purpose: PaymentPurpose.SUBSCRIPTION, planCode: 'pro-yearly', idempotencyKey: 'shared-idem-key-123' },
          {},
        ),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 409,
    );
  });

  it('rejects webhook amount mismatch and expires stale PENDING checkouts without unlocking', async () => {
    const { payments, state } = createHarness();
    const checkout = await payments.createCheckout(
      'user_1',
      { purpose: PaymentPurpose.TEMPLATE_PURCHASE, templateSlug: 'corporate-navy' },
      {},
    );

    const mismatchBody = { providerTxnId: checkout.providerTxnId!, status: 'PAID' as const, amountCents: 100 };
    const mismatchRaw = JSON.stringify(mismatchBody);
    await assert.rejects(
      () =>
        payments.handleKhqrWebhook(
          mismatchBody,
          mismatchRaw,
          computeKhqrWebhookSignature(mismatchRaw, 'sandbox-khqr-secret'),
          {},
        ),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 400,
    );

    // Force payment expiration before webhook arrives
    state.payments[0]!.expiresAt = new Date(Date.now() - 10_000);
    const expiredBody = { providerTxnId: checkout.providerTxnId!, status: 'PAID' as const, amountCents: 499 };
    const expiredRaw = JSON.stringify(expiredBody);
    const ack = await payments.handleKhqrWebhook(
      expiredBody,
      expiredRaw,
      computeKhqrWebhookSignature(expiredRaw, 'sandbox-khqr-secret'),
      {},
    );
    assert.equal(ack.status, PaymentStatus.EXPIRED);
    assert.equal(state.invoices.length, 0);
  });

  it('fails closed in production when KHQR_WEBHOOK_SECRET is missing', () => {
    const { gateway } = createHarness();
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.KHQR_WEBHOOK_SECRET;
    process.env.NODE_ENV = 'production';
    delete process.env.KHQR_WEBHOOK_SECRET;

    try {
      const sig = computeKhqrWebhookSignature('{}', 'sandbox-khqr-secret');
      assert.equal(gateway.verifyWebhookSignature('{}', sig), false);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevSecret !== undefined) process.env.KHQR_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('gates premium PDF exports with 402 until paid, while allowing free templates immediately', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cvb-gate-qa-'));
    process.env.PDF_STORAGE_DIR = dir;
    try {
      const { payments, exportsService } = createHarness();

      // Free template exports without payment
      const freeJob = await exportsService.createPdfExport('user_1', 'res_qa', { templateSlug: 'classic-clean' }, {});
      assert.equal(freeJob.status, 'COMPLETED');

      // Premium template is blocked with 402 before payment
      await assert.rejects(
        () => exportsService.createPdfExport('user_1', 'res_qa', {}, {}),
        (err: unknown) =>
          err instanceof CodedHttpException &&
          err.getStatus() === 402 &&
          (err.getResponse() as { code?: string }).code === 'PREMIUM_TEMPLATE_PAYMENT_REQUIRED',
      );

      // Paying via KHQR unlocks premium PDF export
      const checkout = await payments.createCheckout(
        'user_1',
        { purpose: PaymentPurpose.TEMPLATE_PURCHASE, templateSlug: 'corporate-navy' },
        {},
      );
      await payments.simulateSandboxConfirm('user_1', checkout.paymentId, 'PAID', {});

      const unlockedJob = await exportsService.createPdfExport('user_1', 'res_qa', {}, {});
      assert.equal(unlockedJob.status, 'COMPLETED');
    } finally {
      delete process.env.PDF_STORAGE_DIR;
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('validates checkout and webhook Zod schemas', () => {
    assert.equal(createCheckoutSchema.safeParse({ purpose: 'SUBSCRIPTION' }).success, false);
    assert.equal(createCheckoutSchema.safeParse({ purpose: 'TEMPLATE_PURCHASE' }).success, false);
    assert.equal(createCheckoutSchema.safeParse({ purpose: 'EXPORT_PURCHASE' }).success, false);
    assert.equal(khqrWebhookSchema.safeParse({ status: 'PAID' }).success, false);
  });
});
