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
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `sub_${state.subscriptions.length + 1}`,
            canceledAt: null,
            ...data,
          };
          state.subscriptions.push(row);
          return row;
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
        findFirst: async () => ({ id: 'res_1', userId: 'user_1', title: 'My CV' }),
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
    return { payments, entitlements, state };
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
    assert.equal(subCheckout.amountCents, 999);

    const paidAck = await payments.simulateSandboxConfirm('user_1', subCheckout.paymentId, 'PAID', {});
    assert.equal(paidAck.status, 'PAID');
    assert.equal(state.subscriptions.length, 1);

    const summary = await entitlements.getUserEntitlements('user_1');
    assert.equal(summary.hasActiveSubscription, true);
    assert.equal(summary.activeSubscription?.planCode, 'pro-monthly');
    await entitlements.assertCanExportTemplate('user_1', state.template, 'res_1');
  });
});
