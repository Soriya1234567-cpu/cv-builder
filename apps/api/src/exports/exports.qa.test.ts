import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEmptyResumeDocument, DEFAULT_RESUME_THEME_CONFIG } from '@cv-builder/resume-schema';
import { CodedHttpException } from '../common/api-exception.js';
import { listTemplatesQuerySchema } from '../templates/templates.schemas.js';
import { ExportsService } from './exports.service.js';

describe('ExportsService & TemplatesQuery Sprint 6-8 QA', () => {
  it('parses and validates GET /templates query filter parameters', () => {
    const parsed = listTemplatesQuerySchema.parse({
      category: 'modern',
      jobLevel: 'mid',
      columns: '2',
      atsCompatible: 'true',
      hasPhoto: 'false',
      pageTarget: '1',
      languages: 'en,km,invalid',
      isPremium: 'false',
      search: 'khmer',
    });

    assert.equal(parsed.columns, 2);
    assert.equal(parsed.atsCompatible, true);
    assert.equal(parsed.hasPhoto, false);
    assert.equal(parsed.pageTarget, 1);
    assert.deepEqual(parsed.languages, ['en', 'km']);
    assert.equal(parsed.isPremium, false);

    assert.equal(listTemplatesQuerySchema.safeParse({ columns: '3' }).success, false);
    assert.equal(listTemplatesQuerySchema.safeParse({ pageTarget: '4' }).success, false);
  });

  it('rejects getExportFile with 409 when export is still PENDING and falls back filename safely for Khmer titles', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cvb-pdf-qa-'));
    process.env.PDF_STORAGE_DIR = dir;
    try {
      const doc = createEmptyResumeDocument('km');
      const state = {
        download: {
          id: 'dl_qa_1',
          userId: 'user_1',
          resumeId: 'res_1',
          resumeVersionId: 'ver_1',
          templateVersionId: 'tv_1',
          format: 'PDF',
          status: 'PENDING',
          jobId: null as string | null,
          errorMessage: null as string | null,
          fileUrl: null as string | null,
          fileSizeBytes: null as number | null,
          watermarked: false,
          ipAddress: null as string | null,
          completedAt: null as Date | null,
          createdAt: new Date(),
        },
        resume: {
          id: 'res_1',
          userId: 'user_1',
          title: 'ប្រវត្តិរូបសង្ខេប',
          locale: 'km',
          templateVersionId: 'tv_1',
          themeConfig: DEFAULT_RESUME_THEME_CONFIG,
          template: { slug: 'classic-clean' },
          templateVersion: { engineKey: 'classic-clean' },
          versions: [{ id: 'ver_1', contentJson: doc, themeConfig: DEFAULT_RESUME_THEME_CONFIG }],
        },
      };

      const prisma = {
        resume: {
          findFirst: async () => state.resume,
        },
        template: {
          findFirst: async () => null,
        },
        download: {
          create: async () => state.download,
          findUnique: async () => ({
            ...state.download,
            resume: state.resume,
            resumeVersion: state.resume.versions[0],
          }),
          findFirst: async () => ({
            ...state.download,
            resume: { title: state.resume.title },
          }),
          findMany: async () => [state.download],
          update: async ({ data }: { data: Record<string, unknown> }) => {
            Object.assign(state.download, data);
            return state.download;
          },
        },
        auditLog: {
          create: async () => ({ id: 'audit_1' }),
        },
      };

      const service = new ExportsService(prisma as never);

      await assert.rejects(
        () => service.getExportFile('user_1', 'dl_qa_1'),
        (err: unknown) =>
          err instanceof CodedHttpException &&
          err.getStatus() === 409 &&
          (err.getResponse() as { code?: string }).code === 'EXPORT_NOT_READY',
      );

      await assert.rejects(
        () => service.createPdfExport('user_1', 'res_1', { templateSlug: 'non-existent' }, {}),
        (err: unknown) =>
          err instanceof CodedHttpException &&
          err.getStatus() === 404 &&
          (err.getResponse() as { code?: string }).code === 'TEMPLATE_NOT_FOUND',
      );

      service.setPdfRendererForTests(async () => ({
        buffer: Buffer.from('%PDF-1.4\nKhmer safe title'),
        presetSlug: 'classic-clean',
      }));
      await service.createPdfExport('user_1', 'res_1', {}, {});
      const file = await service.getExportFile('user_1', 'dl_qa_1');
      assert.equal(file.filename, 'resume.pdf');

      const exportsList = await service.listResumeExports('user_1', 'res_1');
      assert.equal(exportsList.length, 1);
    } finally {
      delete process.env.PDF_STORAGE_DIR;
      await rm(dir, { recursive: true, force: true });
    }
  });
});
