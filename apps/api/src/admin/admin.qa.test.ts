import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import 'reflect-metadata';
import { CodedHttpException } from '../common/api-exception.js';
import { ROLES_METADATA_KEY } from '../auth/roles.guard.js';
import { AdminController } from './admin.controller.js';
import { adminUpdateTemplateSchema } from './admin.schemas.js';
import { AdminService } from './admin.service.js';

describe('AdminController RBAC & AdminService QA', () => {
  it('enforces ADMIN role metadata on AdminController', () => {
    const roles = Reflect.getMetadata(ROLES_METADATA_KEY, AdminController) as string[] | undefined;
    assert.deepEqual(roles, ['ADMIN']);
  });

  it('rejects empty template update payloads in Zod schema', () => {
    assert.equal(adminUpdateTemplateSchema.safeParse({}).success, false);
    assert.equal(adminUpdateTemplateSchema.safeParse({ priceCents: -1 }).success, false);
    assert.equal(adminUpdateTemplateSchema.safeParse({ isPublished: true, priceCents: 399 }).success, true);
  });

  it('throws 404 when updating role on deleted or missing user and lists audit logs/subscriptions', async () => {
    const now = new Date('2026-12-02T10:00:00.000Z');
    const prisma = {
      user: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id === 'deleted_u' ? { id: 'deleted_u', deletedAt: now } : null,
      },
      subscription: {
        findMany: async () => [
          {
            id: 'sub_1',
            userId: 'u_1',
            planCode: 'pro-monthly',
            status: 'ACTIVE',
            provider: 'KHQR',
            currentPeriodStart: now,
            currentPeriodEnd: now,
            canceledAt: null,
            user: { email: 'user@example.com' },
          },
        ],
      },
      auditLog: {
        findMany: async () => [
          {
            id: 'log_1',
            actorUserId: 'admin_1',
            action: 'ADMIN_TEMPLATE_UPDATED',
            entityType: 'Template',
            entityId: 'tpl_1',
            metadata: { isPublished: true },
            ipAddress: '127.0.0.1',
            createdAt: now,
            actor: { email: 'admin@cvbuilder.local' },
          },
        ],
      },
    };

    const admin = new AdminService(prisma as never);

    await assert.rejects(
      () => admin.updateUserRole('admin_1', 'deleted_u', { role: 'ADMIN' }, {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
    );
    await assert.rejects(
      () => admin.updateUserRole('admin_1', 'missing_u', { role: 'ADMIN' }, {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
    );

    const subs = await admin.listSubscriptions();
    assert.equal(subs[0]?.userEmail, 'user@example.com');

    const logs = await admin.listAuditLogs();
    assert.equal(logs[0]?.actorEmail, 'admin@cvbuilder.local');
    assert.equal(logs[0]?.action, 'ADMIN_TEMPLATE_UPDATED');
  });
});
