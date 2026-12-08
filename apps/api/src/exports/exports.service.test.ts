import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument, DEFAULT_RESUME_THEME_CONFIG } from '@cv-builder/resume-schema';
import { CodedHttpException } from '../common/api-exception.js';
import { ExportsService } from './exports.service.js';

describe('ExportsService', () => {
  function createHarness(storageDir: string) {
    process.env.PDF_STORAGE_DIR = storageDir;
    const doc = createEmptyResumeDocument('km');
    doc.basics.name = 'សុខា តារា';

    const state = {
      download: {
        id: 'dl_1',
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
        ipAddress: '127.0.0.1',
        completedAt: null as Date | null,
        createdAt: new Date(),
      },
      resume: {
        id: 'res_1',
        userId: 'user_1',
        title: 'Khmer Software CV',
        locale: 'km',
        unlockedAt: null as Date | null,
        unlockedBySubscriptionId: null as string | null,
        templateVersionId: 'tv_1',
        themeConfig: DEFAULT_RESUME_THEME_CONFIG,
        template: { slug: 'phnom-penh-modern' },
        templateVersion: { engineKey: 'phnom-penh-modern' },
        versions: [{ id: 'ver_1', contentJson: doc, themeConfig: DEFAULT_RESUME_THEME_CONFIG }],
      },
      auditActions: [] as string[],
    };

    const prisma = {
      resume: {
        findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
          where.id === 'res_1' && where.userId === 'user_1' ? state.resume : null,
      },
      template: {
        findFirst: async () => ({
          id: 'tpl_2',
          slug: 'corporate-navy',
          versions: [{ id: 'tv_2', engineKey: 'corporate-navy' }],
        }),
      },
      download: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(state.download, data);
          return state.download;
        },
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id === state.download.id
            ? {
                ...state.download,
                resume: state.resume,
                resumeVersion: state.resume.versions[0],
              }
            : null,
        findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
          where.id === state.download.id && where.userId === 'user_1'
            ? { ...state.download, resume: { title: state.resume.title } }
            : null,
        findMany: async () => [state.download],
        update: async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(state.download, data);
          return state.download;
        },
      },
      auditLog: {
        create: async ({ data }: { data: { action: string } }) => {
          state.auditActions.push(data.action);
          return { id: 'audit_1' };
        },
      },
    };

    const service = new ExportsService(prisma as never);
    return { service, state };
  }

  it('creates a watermarked PDF export when unpaid, and clean export once unlocked', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cvb-pdf-test-'));
    try {
      const { service, state } = createHarness(dir);
      let capturedKey: string | null | undefined;
      let capturedWatermark: boolean | undefined;
      service.setPdfRendererForTests(async (input) => {
        capturedKey = input.templateKey;
        capturedWatermark = input.watermarked;
        return {
          buffer: Buffer.from('%PDF-1.4\nKhmer A4'),
          presetSlug: input.templateKey ?? 'corporate-navy',
        };
      });

      const job = await service.createPdfExport('user_1', 'res_1', {}, { ipAddress: '127.0.0.1' });
      assert.equal(capturedKey, 'phnom-penh-modern');
      assert.equal(capturedWatermark, true);
      assert.equal(job.status, 'COMPLETED');
      assert.equal(job.watermarked, true);
      assert.equal(job.fileUrl, '/exports/dl_1/file');
      assert.equal(state.download.watermarked, true);
      assert.equal(state.auditActions.includes('PDF_EXPORT_REQUESTED'), true);

      // Unlock resume and re-export -> clean unwatermarked PDF
      state.resume.unlockedAt = new Date();
      const cleanJob = await service.createPdfExport('user_1', 'res_1', {}, { ipAddress: '127.0.0.1' });
      assert.equal(capturedWatermark, false);
      assert.equal(cleanJob.watermarked, false);
      assert.equal(state.download.watermarked, false);

      const file = await service.getExportFile('user_1', 'dl_1');
      assert.equal(file.filename, 'khmer-software-cv.pdf');
      assert.ok(file.buffer.toString('utf8').startsWith('%PDF-1.4'));
    } finally {
      delete process.env.PDF_STORAGE_DIR;
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('enforces ownership on resume export and download retrieval', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cvb-pdf-test-'));
    try {
      const { service } = createHarness(dir);
      await assert.rejects(
        () => service.createPdfExport('other_user', 'res_1', {}, {}),
        (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
      );
      await assert.rejects(
        () => service.getExportStatus('other_user', 'dl_1'),
        (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
      );
    } finally {
      delete process.env.PDF_STORAGE_DIR;
      await rm(dir, { recursive: true, force: true });
    }
  });
});
