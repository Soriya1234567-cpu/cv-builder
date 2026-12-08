import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HttpStatus, Inject, Injectable, Logger, Optional, type OnModuleDestroy } from '@nestjs/common';
import { ExportFormat, ExportStatus, type Download } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  validateResumeDocument,
  validateResumeThemeConfig,
  type ResumeDocument,
  type ResumeThemeConfig,
} from '@cv-builder/resume-schema';
import { renderResumeToPdf } from '@cv-builder/pdf';
import type { PdfExportJobResponse } from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { EntitlementsService, type TemplateAccessTarget } from '../payments/entitlements.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import type { CreatePdfExportDto } from './exports.schemas.js';

export interface PdfExportQueueJobData {
  downloadId: string;
  resumeId: string;
  templateKey: string;
}

export type PdfRenderFn = (input: {
  document: ResumeDocument;
  templateKey?: string | null;
  themeConfig?: ResumeThemeConfig;
  watermarked?: boolean;
}) => Promise<{ buffer: Buffer; presetSlug: string }>;

const PDF_QUEUE_NAME = 'pdf-export';

@Injectable()
export class ExportsService implements OnModuleDestroy {
  private readonly logger = new Logger(ExportsService.name);
  private queue: Queue<PdfExportQueueJobData> | null = null;
  private worker: Worker<PdfExportQueueJobData> | null = null;
  private renderPdfImpl: PdfRenderFn = renderResumeToPdf;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(EntitlementsService) private readonly entitlements?: EntitlementsService,
  ) {
    if (process.env.ENABLE_PDF_QUEUE === 'true' && process.env.REDIS_URL) {
      const connection = { url: process.env.REDIS_URL };
      this.queue = new Queue<PdfExportQueueJobData>(PDF_QUEUE_NAME, { connection });
      this.worker = new Worker<PdfExportQueueJobData>(
        PDF_QUEUE_NAME,
        async (job) => {
          await this.processDownload(job.data.downloadId, job.data.templateKey);
        },
        { connection },
      );
      this.worker.on('failed', (job, err) => {
        this.logger.error(`BullMQ PDF job ${job?.id ?? 'unknown'} failed: ${err.message}`);
      });
    }
  }

  /** Test hook to swap Playwright PDF renderer in unit/integration tests. */
  setPdfRendererForTests(fn: PdfRenderFn): void {
    this.renderPdfImpl = fn;
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }

  private getStorageDir(): string {
    return process.env.PDF_STORAGE_DIR ?? join(tmpdir(), 'cv-builder-exports');
  }

  private getLocalPdfPath(downloadId: string): string {
    return join(this.getStorageDir(), `${downloadId}.pdf`);
  }

  private toJobResponse(download: Download): PdfExportJobResponse {
    return {
      downloadId: download.id,
      resumeId: download.resumeId,
      status: download.status,
      jobId: download.jobId,
      fileUrl: download.fileUrl,
      fileSizeBytes: download.fileSizeBytes,
      watermarked: download.watermarked,
      errorMessage: download.errorMessage,
      createdAt: download.createdAt.toISOString(),
      completedAt: download.completedAt?.toISOString() ?? null,
    };
  }

  private resolveDocument(raw: unknown, locale: string): ResumeDocument {
    const validated = validateResumeDocument(raw);
    return validated.valid
      ? validated.data
      : createEmptyResumeDocument(locale === 'km' ? 'km' : 'en');
  }

  private resolveTheme(raw: unknown): ResumeThemeConfig {
    const validated = validateResumeThemeConfig(raw);
    return validated.valid ? validated.data : DEFAULT_RESUME_THEME_CONFIG;
  }

  async createPdfExport(
    userId: string,
    resumeId: string,
    dto: CreatePdfExportDto,
    meta: RequestMeta,
  ): Promise<PdfExportJobResponse> {
    const resume = await this.prisma.resume.findFirst({
      where: { id: resumeId, userId },
      include: {
        template: true,
        templateVersion: true,
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
    });

    if (!resume) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'RESUME_NOT_FOUND', 'Resume not found');
    }

    let templateVersionId = resume.templateVersionId;
    let templateKey =
      dto.templateSlug ??
      resume.templateVersion?.engineKey ??
      resume.template?.slug ??
      'corporate-navy';
    let entitlementTarget: TemplateAccessTarget | null = resume.template
      ? {
          id: resume.template.id,
          slug: resume.template.slug,
          isPremium: Boolean(resume.template.isPremium),
        }
      : null;

    if (dto.templateId || dto.templateSlug) {
      const targetTemplate = await this.prisma.template.findFirst({
        where: {
          isPublished: true,
          ...(dto.templateId ? { id: dto.templateId } : { slug: dto.templateSlug ?? undefined }),
        },
        include: {
          versions: {
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });
      if (!targetTemplate) {
        throw new CodedHttpException(
          HttpStatus.NOT_FOUND,
          'TEMPLATE_NOT_FOUND',
          'Requested template not found',
        );
      }
      templateVersionId = targetTemplate.versions[0]?.id ?? null;
      templateKey = targetTemplate.versions[0]?.engineKey ?? targetTemplate.slug;
      entitlementTarget = {
        id: targetTemplate.id,
        slug: targetTemplate.slug,
        isPremium: Boolean(targetTemplate.isPremium),
      };
    }

    const gate = this.entitlements ?? new EntitlementsService(this.prisma);
    if (entitlementTarget?.isPremium) {
      await gate.assertCanExportTemplate(userId, entitlementTarget, resume.id);
    }

    const cleanAccess = await gate.resolveOrConsumeExportCleanAccess(userId, resume.id);

    const latestVersion = resume.versions[0];
    const download = await this.prisma.download.create({
      data: {
        userId,
        resumeId: resume.id,
        resumeVersionId: latestVersion?.id ?? null,
        templateVersionId,
        format: ExportFormat.PDF,
        status: ExportStatus.PENDING,
        watermarked: cleanAccess.watermarked,
        ipAddress: meta.ipAddress ?? null,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorUserId: userId,
        action: 'PDF_EXPORT_REQUESTED',
        entityType: 'Download',
        entityId: download.id,
        metadata: { resumeId: resume.id, templateKey },
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    });

    if (this.queue) {
      const job = await this.queue.add('render-pdf', {
        downloadId: download.id,
        resumeId: resume.id,
        templateKey,
      });
      const queued = await this.prisma.download.update({
        where: { id: download.id },
        data: { jobId: job.id ?? download.id },
      });
      return this.toJobResponse(queued);
    }

    const completed = await this.processDownload(download.id, templateKey);
    return this.toJobResponse(completed);
  }

  async processDownload(downloadId: string, templateKey: string): Promise<Download> {
    const download = await this.prisma.download.findUnique({
      where: { id: downloadId },
      include: {
        resume: {
          include: {
            versions: {
              orderBy: { versionNumber: 'desc' },
              take: 1,
            },
          },
        },
        resumeVersion: true,
      },
    });

    if (!download) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'EXPORT_NOT_FOUND', 'Export job not found');
    }

    await this.prisma.download.update({
      where: { id: downloadId },
      data: { status: ExportStatus.PROCESSING },
    });

    try {
      const contentSource =
        download.resumeVersion?.contentJson ?? download.resume.versions[0]?.contentJson;
      const themeSource =
        download.resume.themeConfig ?? download.resumeVersion?.themeConfig;

      const document = this.resolveDocument(contentSource, download.resume.locale);
      const themeConfig = this.resolveTheme(themeSource);

      const rendered = await this.renderPdfImpl({
        document,
        templateKey,
        themeConfig,
        watermarked: download.watermarked,
      });

      const storageDir = this.getStorageDir();
      await mkdir(storageDir, { recursive: true });
      const filePath = this.getLocalPdfPath(downloadId);
      await writeFile(filePath, rendered.buffer);

      return await this.prisma.download.update({
        where: { id: downloadId },
        data: {
          status: ExportStatus.COMPLETED,
          fileUrl: `/exports/${downloadId}/file`,
          fileSizeBytes: rendered.buffer.byteLength,
          completedAt: new Date(),
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF rendering failed';
      this.logger.error(
        `PDF export failed for download=${downloadId} template=${templateKey}: ${message}`,
        err instanceof Error ? err.stack : undefined,
      );
      await this.prisma.download.update({
        where: { id: downloadId },
        data: {
          status: ExportStatus.FAILED,
          errorMessage: message,
        },
      });
      throw new CodedHttpException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        'PDF_EXPORT_FAILED',
        'Failed to generate PDF export',
      );
    }
  }

  async listResumeExports(userId: string, resumeId: string): Promise<PdfExportJobResponse[]> {
    const resume = await this.prisma.resume.findFirst({
      where: { id: resumeId, userId },
      select: { id: true },
    });
    if (!resume) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'RESUME_NOT_FOUND', 'Resume not found');
    }

    const downloads = await this.prisma.download.findMany({
      where: { resumeId, userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return downloads.map((d) => this.toJobResponse(d));
  }

  async getExportStatus(userId: string, downloadId: string): Promise<PdfExportJobResponse> {
    const download = await this.prisma.download.findFirst({
      where: { id: downloadId, userId },
    });
    if (!download) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'EXPORT_NOT_FOUND', 'Export job not found');
    }
    return this.toJobResponse(download);
  }

  async getExportFile(
    userId: string,
    downloadId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const download = await this.prisma.download.findFirst({
      where: { id: downloadId, userId },
      include: {
        resume: { select: { title: true } },
      },
    });
    if (!download) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'EXPORT_NOT_FOUND', 'Export job not found');
    }
    if (download.status !== ExportStatus.COMPLETED) {
      throw new CodedHttpException(
        HttpStatus.CONFLICT,
        'EXPORT_NOT_READY',
        'PDF export is not completed yet',
      );
    }

    const filePath = this.getLocalPdfPath(download.id);
    const buffer = await readFile(filePath);
    const safeTitle =
      download.resume.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '') || 'resume';
    return {
      buffer,
      filename: `${safeTitle}.pdf`,
    };
  }
}
