import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CodedHttpException } from '../common/api-exception.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AdminService } from './admin.service.js';

describe('AdminService & RolesGuard', () => {
  it('enforces ADMIN role with 403 for regular USER and 401 when unauthenticated', () => {
    const reflector = {
      getAllAndOverride: () => ['ADMIN'],
    };
    const guard = new RolesGuard(reflector as never);

    const makeContext = (role?: 'USER' | 'ADMIN') => ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => (role ? { auth: { user: { id: 'u1', role }, sessionId: 's1' } } : {}),
      }),
    });

    assert.throws(
      () => guard.canActivate(makeContext() as never),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );
    assert.throws(
      () => guard.canActivate(makeContext('USER') as never),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 403,
    );
    assert.equal(guard.canActivate(makeContext('ADMIN') as never), true);
  });

  it('aggregates overview metrics and updates template publish/premium pricing with audit log', async () => {
    const templateRow = {
      id: 'tpl_1',
      slug: 'classic-clean',
      nameEn: 'Classic Clean',
      nameKm: 'បុរាណស្អាត',
      descriptionEn: 'Clean layout',
      descriptionKm: null,
      industry: 'general',
      jobLevel: 'all',
      style: 'professional',
      columns: 1,
      recommendedPages: 1,
      isAtsFriendly: true,
      supportsPhoto: false,
      supportsEnglish: true,
      supportsKhmer: true,
      isPremium: false,
      priceCents: 0,
      isPublished: true,
      thumbnailUrl: null,
      updatedAt: new Date(),
      category: { slug: 'professional', nameEn: 'Professional', nameKm: null },
      tags: [{ slug: 'free' }],
      versions: [{ engineKey: 'classic-clean', layoutConfig: { columns: 1 } }],
    };

    const auditActions: string[] = [];
    const tx = {
      template: {
        findUnique: async () => templateRow,
        update: async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(templateRow, data);
          return templateRow;
        },
      },
      auditLog: {
        create: async ({ data }: { data: { action: string } }) => {
          auditActions.push(data.action);
          return { id: 'audit_1' };
        },
      },
    };

    const prisma = {
      ...tx,
      user: { count: async () => 12 },
      resume: { count: async () => 25 },
      template: {
        ...tx.template,
        count: async ({ where }: { where?: { isPublished?: boolean } } = {}) =>
          where?.isPublished ? 30 : 32,
      },
      payment: {
        count: async () => 4,
        aggregate: async () => ({ _sum: { amountCents: 1896 } }),
        findMany: async () => [],
      },
      subscription: { count: async () => 2 },
      download: { count: async () => 19 },
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    const admin = new AdminService(prisma as never);
    const overview = await admin.getOverview();
    assert.equal(overview.totals.users, 12);
    assert.equal(overview.totals.revenueCents, 1896);
    assert.equal(overview.totals.publishedTemplates, 30);

    const updated = await admin.updateTemplate(
      'admin_1',
      'tpl_1',
      { isPremium: true, isPublished: false },
      { ipAddress: '127.0.0.1' },
    );
    assert.equal(updated.isPremium, true);
    assert.equal(updated.priceCents, 299);
    assert.equal(updated.isPublished, false);
    assert.deepEqual(auditActions, ['ADMIN_TEMPLATE_UPDATED']);
  });
});
