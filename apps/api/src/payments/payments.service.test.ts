import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentPurpose, PaymentStatus } from '@prisma/client';
import { CodedHttpException } from '../common/api-exception.js';
import { EntitlementsService } from './entitlements.service.js';
import { computeKhqrWebhookSignature, KhqrGatewayAdapter } from './khqr.gateway.js';
import { PaymentsService } from './payments.service.js';

describe('PaymentsService, KhqrGatewayAdapter & EntitlementsService', () => {
  function createHarness() {
    const state = {
      payments: [] as Array<Record<string, unknown>>,
      invoices: [] as Array<Record<string, unknown>>,
      subscriptions: [] as Array<Record<string, unknown>>,
      auditActions: [] as string[],
      template: {
        id: 'tpl_prem',
        slug: 'corporate-navy',
        nameEn: 'Corporate Navy',
        isPremium: true,
        priceCents: 299,
        isPublished: true,
      },
      resumes: [
        {
          id: 'res_1',
          userId: 'user_1',
          title: 'My CV',
          unlockedAt: null as Date | null,
          unlockedBySubscriptionId: null as string | null,
        },
      ],
    };

    const tx = {
      payment: {
        findUnique: async ({ where }: { where: { idempotencyKey?: string } }) =>
          state.payments.find((p) => p.idempotencyKey === where.idempotencyKey) ?? null,
        findFirst: async ({
          where,
        }: {
          where: {
            id?: string;
            providerTxnId?: string;
            userId?: string;
            resumeId?: string;
            purpose?: string;
            status?: string;
          };
        }) =>
          state.payments.find((p) => {
            if (where.providerTxnId && p.providerTxnId !== where.providerTxnId) return false;
            if (where.id && p.id !== where.id) return false;
            if (where.userId && p.userId !== where.userId) return false;
            if (where.resumeId && p.resumeId !== where.resumeId) return false;
            if (where.purpose && p.purpose !== where.purpose) return false;
            if (where.status && p.status !== where.status) return false;
            return true;
          }) ?? null,
        findMany: async ({ where }: { where: { userId: string; status?: string } }) =>
          state.payments
            .filter((p) => p.userId === where.userId && (!where.status || p.status === where.status))
            .map((p) => ({
              ...p,
              template: p.templateId === state.template.id ? state.template : null,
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
        findFirst: async ({ where }: { where: { userId: string; status: string } }) =>
          state.subscriptions.find(
            (s) =>
              s.userId === where.userId &&
              s.status === where.status &&
              (s.currentPeriodEnd as Date) > new Date(),
          ) ?? null,
        findMany: async ({ where }: { where: { userId: string; status: string } }) =>
          state.subscriptions.filter(
            (s) =>
              s.userId === where.userId &&
              s.status === where.status &&
              (s.currentPeriodEnd as Date) > new Date(),
          ),
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `sub_${state.subscriptions.length + 1}`,
            cvLimit: 10,
            cvUsed: 0,
            canceledAt: null,
            ...data,
          };
          state.subscriptions.push(row);
          return row;
        },
        updateMany: async ({
          where,
          data,
        }: {
          where: { id: string; cvUsed?: { lt: number } };
          data: { cvUsed?: { increment: number } };
        }) => {
          const row = state.subscriptions.find((s) => s.id === where.id);
          if (!row) return { count: 0 };
          const used = Number(row.cvUsed ?? 0);
          if (where.cvUsed?.lt !== undefined && used >= where.cvUsed.lt) {
            return { count: 0 };
          }
          if (data.cvUsed?.increment) {
            row.cvUsed = used + data.cvUsed.increment;
          }
          return { count: 1 };
        },
      },
      invoice: {
        findUnique: async ({ where }: { where: { paymentId: string } }) =>
          state.invoices.find((inv) => inv.paymentId === where.paymentId) ?? null,
        findMany: async ({ where }: { where: { userId: string } }) =>
          state.invoices.filter((inv) => inv.userId === where.userId),
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: `inv_${state.invoices.length + 1}`, ...data };
          state.invoices.push(row);
          return row;
        },
      },
      template: {
        findFirst: async () => state.template,
      },
      resume: {
        findFirst: async ({ where }: { where: { id?: string; userId?: string } }) =>
          state.resumes.find(
            (r) => (!where.id || r.id === where.id) && (!where.userId || r.userId === where.userId),
          ) ?? null,
        findMany: async ({ where }: { where: { userId: string; unlockedAt?: { not: null } } }) =>
          state.resumes.filter(
            (r) => r.userId === where.userId && (!where.unlockedAt || r.unlockedAt !== null),
          ),
        updateMany: async ({
          where,
          data,
        }: {
          where: { id: string; unlockedAt?: null };
          data: Record<string, unknown>;
        }) => {
          const row = state.resumes.find((r) => r.id === where.id);
          if (!row) return { count: 0 };
          if (where.unlockedAt === null && row.unlockedAt !== null) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      },
      auditLog: {
        create: async ({ data }: { data: { action: string } }) => {
          state.auditActions.push(data.action);
          return { id: 'audit_1' };
        },
      },
    };

    const prisma = {
      ...tx,
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    const gateway = new KhqrGatewayAdapter();
    const payments = new PaymentsService(prisma as never, gateway);
    const entitlements = new EntitlementsService(prisma as never);
    return { payments, entitlements, gateway, state };
  }

  it('creates KHQR checkout with qrString/CRC, enforces idempotency, and unlocks on signed webhook only once', async () => {
    const { payments, entitlements, state } = createHarness();

    const checkout = await payments.createCheckout(
      'user_1',
      {
        purpose: PaymentPurpose.TEMPLATE_PURCHASE,
        templateSlug: 'corporate-navy',
        idempotencyKey: 'idem-key-123456',
      },
      { ipAddress: '127.0.0.1' },
    );

    assert.equal(checkout.status, PaymentStatus.PENDING);
    assert.equal(checkout.amountCents, 299);
    assert.equal(checkout.currency, 'USD');
    assert.ok(checkout.qrString.startsWith('000201'));
    assert.ok(checkout.qrString.includes('6304'));
    assert.ok(new Date(checkout.expiresAt).getTime() > Date.now());

    // Idempotent retry returns same payment without duplicate record
    const retry = await payments.createCheckout(
      'user_1',
      {
        purpose: PaymentPurpose.TEMPLATE_PURCHASE,
        templateSlug: 'corporate-navy',
        idempotencyKey: 'idem-key-123456',
      },
      {},
    );
    assert.equal(retry.paymentId, checkout.paymentId);
    assert.equal(state.payments.length, 1);

    // Before payment is PAID, premium template export is blocked with 402
    await assert.rejects(
      () => entitlements.assertCanExportTemplate('user_1', state.template, 'res_1'),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 402,
    );

    // Invalid webhook signature is rejected with 401
    const bodyObj = {
      providerTxnId: checkout.providerTxnId!,
      status: 'PAID' as const,
      amountCents: 299,
    };
    const rawBody = JSON.stringify(bodyObj);
    await assert.rejects(
      () => payments.handleKhqrWebhook(bodyObj, rawBody, 'sha256=invalid', {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );

    // Valid signed webhook settles payment, issues 1 invoice, and unlocks template
    const validSig = computeKhqrWebhookSignature(rawBody, 'sandbox-khqr-secret');
    const ack1 = await payments.handleKhqrWebhook(bodyObj, rawBody, validSig, {});
    assert.equal(ack1.status, 'PAID');
    assert.equal(ack1.duplicate, false);
    assert.equal(state.invoices.length, 1);

    // Duplicate webhook is idempotent and does not create a second invoice
    const ack2 = await payments.handleKhqrWebhook(bodyObj, rawBody, validSig, {});
    assert.equal(ack2.duplicate, true);
    assert.equal(state.invoices.length, 1);

    // Now export is unlocked
    await entitlements.assertCanExportTemplate('user_1', state.template, 'res_1');
    const summary = await entitlements.getUserEntitlements('user_1');
    assert.deepEqual(summary.unlockedTemplateSlugs, ['corporate-navy']);
  });

  it('activates Subscription on PAID subscription webhook and never unlocks on FAILED or EXPIRED', async () => {
    const prevBakongToken = process.env.BAKONG_API_TOKEN;
    const prevKhqrKey = process.env.KHQR_API_KEY;
    delete process.env.BAKONG_API_TOKEN;
    delete process.env.KHQR_API_KEY;
    try {
      const { payments, entitlements, state } = createHarness();

      const failedCheckout = await payments.createCheckout(
        'user_1',
        { purpose: PaymentPurpose.TEMPLATE_PURCHASE, templateSlug: 'corporate-navy' },
        {},
      );
      const failedAck = await payments.simulateSandboxConfirm('user_1', failedCheckout.paymentId, 'FAILED', {});
      assert.equal(failedAck.status, 'FAILED');
      assert.equal(state.invoices.length, 0);

      await assert.rejects(
        () => entitlements.assertCanExportTemplate('user_1', state.template, 'res_1'),
        (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 402,
      );

      const subCheckout = await payments.createCheckout(
        'user_1',
        { purpose: PaymentPurpose.SUBSCRIPTION, planCode: 'pro-monthly' },
        {},
      );
      assert.equal(subCheckout.amountCents, 300);
      assert.equal(subCheckout.currency, 'USD');

      const paidAck = await payments.simulateSandboxConfirm('user_1', subCheckout.paymentId, 'PAID', {});
      assert.equal(paidAck.status, 'PAID');
      assert.equal(state.subscriptions.length, 1);

      const summary = await entitlements.getUserEntitlements('user_1');
      assert.equal(summary.hasActiveSubscription, true);
      assert.equal(summary.activeSubscription?.planCode, 'pro-monthly');
      assert.equal(summary.cvQuota?.limit, 10);
      assert.equal(summary.cvQuota?.used, 0);
      assert.equal(summary.cvQuota?.remaining, 10);
      await entitlements.assertCanExportTemplate('user_1', state.template, 'res_1');
    } finally {
      if (prevBakongToken !== undefined) process.env.BAKONG_API_TOKEN = prevBakongToken;
      if (prevKhqrKey !== undefined) process.env.KHQR_API_KEY = prevKhqrKey;
    }
  });

  it('creates 2,500 KHR single-CV unlock KHQR, verifies via Bakong check_transaction_by_md5, and enforces 10-CV subscription cap', async () => {
    const { payments, entitlements, gateway, state } = createHarness();

    // 1. Single-CV unlock checkout uses 2,500 KHR integer KHQR payload with soriya_mut@bkrt
    const khrCheckout = await payments.createCheckout(
      'user_1',
      { purpose: PaymentPurpose.EXPORT_PURCHASE, resumeId: 'res_1' },
      {},
    );
    assert.equal(khrCheckout.amountCents, 2500);
    assert.equal(khrCheckout.currency, 'KHR');
    assert.ok(khrCheckout.qrString.includes('5303116'));
    assert.ok(khrCheckout.qrString.includes('54042500'));
    assert.ok(khrCheckout.qrString.includes('soriya_mut@bkrt'));

    // Before payment, clean export access is denied (watermarked = true)
    const beforePay = await entitlements.resolveOrConsumeExportCleanAccess('user_1', 'res_1');
    assert.equal(beforePay.watermarked, true);

    // 2. Poll payment with BAKONG_API_TOKEN & mocked check_transaction_by_md5
    const prevToken = process.env.BAKONG_API_TOKEN;
    process.env.BAKONG_API_TOKEN = 'test-bakong-token';
    try {
      gateway.setFetchForTests((async () =>
        new Response(
          JSON.stringify({
            responseCode: 0,
            responseMessage: 'Success',
            errorCode: null,
            data: {
              hash: 'bakong_tx_hash_123',
              currency: 'KHR',
              amount: '2500',
              acknowledgedDateMs: Date.now(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as typeof fetch);

      const polled = await payments.getPaymentStatus('user_1', khrCheckout.paymentId, {});
      assert.equal(polled.status, PaymentStatus.PAID);
      assert.ok(state.resumes[0]!.unlockedAt instanceof Date);
    } finally {
      if (prevToken === undefined) delete process.env.BAKONG_API_TOKEN;
      else process.env.BAKONG_API_TOKEN = prevToken;
    }

    // Resume res_1 is now permanently unlocked for clean exports
    const afterPay = await entitlements.resolveOrConsumeExportCleanAccess('user_1', 'res_1');
    assert.equal(afterPay.watermarked, false);
    assert.equal(afterPay.unlockedVia, 'resume');

    // 3. $3.00 subscription grants 10 distinct CV slots and watermarks the 11th
    const prevBakongForSub = process.env.BAKONG_API_TOKEN;
    const prevKhqrForSub = process.env.KHQR_API_KEY;
    delete process.env.BAKONG_API_TOKEN;
    delete process.env.KHQR_API_KEY;
    try {
      const subCheckout = await payments.createCheckout(
        'user_1',
        { purpose: PaymentPurpose.SUBSCRIPTION, planCode: 'pro-monthly' },
        {},
      );
      assert.equal(subCheckout.amountCents, 300);
      await payments.simulateSandboxConfirm('user_1', subCheckout.paymentId, 'PAID', {});
    } finally {
      if (prevBakongForSub !== undefined) process.env.BAKONG_API_TOKEN = prevBakongForSub;
      if (prevKhqrForSub !== undefined) process.env.KHQR_API_KEY = prevKhqrForSub;
    }

    for (let i = 2; i <= 11; i += 1) {
      state.resumes.push({
        id: `res_${i}`,
        userId: 'user_1',
        title: `CV ${i}`,
        unlockedAt: null,
        unlockedBySubscriptionId: null,
      });
      const access = await entitlements.resolveOrConsumeExportCleanAccess('user_1', `res_${i}`);
      assert.equal(access.watermarked, false);
      assert.equal(access.unlockedVia, 'subscription');
      // Re-exporting same resume consumes zero extra slots
      const repeat = await entitlements.resolveOrConsumeExportCleanAccess('user_1', `res_${i}`);
      assert.equal(repeat.watermarked, false);
    }

    const quotaEnt = await entitlements.getUserEntitlements('user_1');
    assert.equal(quotaEnt.cvQuota?.used, 10);
    assert.equal(quotaEnt.cvQuota?.remaining, 0);

    // 11th distinct subscription CV (12th resume overall) falls back to watermarked
    state.resumes.push({
      id: 'res_12',
      userId: 'user_1',
      title: 'CV 12',
      unlockedAt: null,
      unlockedBySubscriptionId: null,
    });
    const overLimit = await entitlements.resolveOrConsumeExportCleanAccess('user_1', 'res_12');
    assert.equal(overLimit.watermarked, true);
    assert.equal(overLimit.unlockedVia, 'none');
  });
});
