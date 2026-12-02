import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CodedHttpException } from '../common/api-exception.js';
import { TemplatesService } from './templates.service.js';

describe('TemplatesService', () => {
  function createHarness() {
    let capturedWhere: Record<string, unknown> | null = null;
    const sampleRow = {
      id: 'tpl_1',
      slug: 'phnom-penh-modern',
      nameEn: 'Phnom Penh Modern',
      nameKm: 'ភ្នំពេញទំនើប',
      descriptionEn: 'Modern two-column layout',
      descriptionKm: 'ប្លង់ទំនើបជួរឈរពីរ',
      categoryId: 'cat_modern',
      industry: 'general',
      jobLevel: 'mid',
      style: 'modern',
      columns: 2,
      recommendedPages: 1,
      isAtsFriendly: true,
      supportsPhoto: true,
      supportsEnglish: true,
      supportsKhmer: true,
      isPremium: false,
      priceCents: 0,
      isPublished: true,
      thumbnailUrl: null,
      previewConfig: null,
      sortOrder: 4,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: { id: 'cat_modern', slug: 'modern', nameEn: 'Modern', nameKm: 'ទំនើប', sortOrder: 2 },
      tags: [{ slug: 'khmer-ready' }, { slug: 'two-column' }],
      versions: [
        {
          id: 'tv_1',
          engineKey: 'phnom-penh-modern',
          layoutConfig: { columns: 2, pageSize: 'A4' },
        },
      ],
    };

    const prisma = {
      template: {
        findMany: async ({ where }: { where: Record<string, unknown> }) => {
          capturedWhere = where;
          return [sampleRow];
        },
        findFirst: async ({ where }: { where: { slug: string } }) =>
          where.slug === 'phnom-penh-modern' ? sampleRow : null,
      },
      templateCategory: {
        findMany: async () => [{ slug: 'modern', nameEn: 'Modern', nameKm: 'ទំនើប' }],
      },
    };

    return {
      service: new TemplatesService(prisma as never),
      getCapturedWhere: () => capturedWhere,
    };
  }

  it('maps marketplace filter params and normalizes TemplateCatalogItem fields', async () => {
    const { service, getCapturedWhere } = createHarness();
    const res = await service.list({
      category: 'modern',
      jobLevel: 'mid',
      columns: 2,
      atsCompatible: true,
      hasPhoto: true,
      pageTarget: 1,
      languages: ['en', 'km'],
      isPremium: false,
    });

    assert.equal(res.total, 1);
    assert.equal(res.templates[0]?.atsCompatible, true);
    assert.equal(res.templates[0]?.hasPhoto, true);
    assert.equal(res.templates[0]?.pageTarget, 1);
    assert.deepEqual(res.templates[0]?.languages, ['en', 'km']);
    assert.equal(res.templates[0]?.engineKey, 'phnom-penh-modern');

    const where = getCapturedWhere() as Record<string, unknown>;
    assert.equal(where.columns, 2);
    assert.equal(where.isAtsFriendly, true);
    assert.equal(where.supportsPhoto, true);
    assert.equal(where.recommendedPages, 1);
    assert.equal(where.supportsEnglish, true);
    assert.equal(where.supportsKhmer, true);
  });

  it('throws 404 for unknown template slug', async () => {
    const { service } = createHarness();
    await assert.rejects(
      () => service.getBySlug('missing-template'),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
    );
  });
});
