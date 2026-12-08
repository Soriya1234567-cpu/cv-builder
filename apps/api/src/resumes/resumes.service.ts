import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Prisma, ResumeSectionType, type Resume, type ResumeVersion } from '@prisma/client';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  validateResumeDocument,
  validateResumeThemeConfig,
  type ResumeDocument,
  type ResumeLocale,
  type ResumeSectionKey,
  type ResumeSectionMeta,
  type ResumeThemeConfig,
} from '@cv-builder/resume-schema';
import type {
  AutosaveResumeResponse,
  ResumeDetail,
  ResumeSummary,
  ResumeVersionSummary,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { generateOpaqueToken } from '../common/crypto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import type {
  AutosaveResumeDto,
  CreateResumeDto,
  UpdateResumeDto,
  UpdateSectionDto,
} from './resumes.schemas.js';

const SECTION_KEY_TO_PRISMA_TYPE: Record<ResumeSectionKey, ResumeSectionType> = {
  basics: ResumeSectionType.CUSTOM,
  summary: ResumeSectionType.SUMMARY,
  work: ResumeSectionType.WORK,
  education: ResumeSectionType.EDUCATION,
  skills: ResumeSectionType.SKILLS,
  projects: ResumeSectionType.PROJECTS,
  certificates: ResumeSectionType.CERTIFICATIONS,
  languages: ResumeSectionType.LANGUAGES,
  awards: ResumeSectionType.AWARDS,
  custom: ResumeSectionType.CUSTOM,
};

@Injectable()
export class ResumesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private toLocale(value: string): ResumeLocale {
    return value === 'km' ? 'km' : 'en';
  }

  private toSummary(resume: Resume): ResumeSummary {
    return {
      id: resume.id,
      title: resume.title,
      locale: this.toLocale(resume.locale),
      status: resume.status,
      templateId: resume.templateId,
      lastAutosavedAt: resume.lastAutosavedAt?.toISOString() ?? null,
      unlockedAt: resume.unlockedAt?.toISOString() ?? null,
      unlockedBySubscriptionId: resume.unlockedBySubscriptionId ?? null,
      createdAt: resume.createdAt.toISOString(),
      updatedAt: resume.updatedAt.toISOString(),
    };
  }

  private toVersionSummary(version: ResumeVersion): ResumeVersionSummary {
    return {
      id: version.id,
      versionNumber: version.versionNumber,
      label: version.label,
      createdAt: version.createdAt.toISOString(),
    };
  }

  private resolveDocument(raw: unknown, locale: ResumeLocale): ResumeDocument {
    const validated = validateResumeDocument(raw);
    return validated.valid ? validated.data : createEmptyResumeDocument(locale);
  }

  private resolveThemeConfig(raw: unknown): ResumeThemeConfig {
    const validated = validateResumeThemeConfig(raw);
    return validated.valid ? validated.data : DEFAULT_RESUME_THEME_CONFIG;
  }

  private validateIncomingDocument(raw: unknown): ResumeDocument {
    const result = validateResumeDocument(raw);
    if (!result.valid) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'INVALID_RESUME_DOCUMENT',
        'Resume document does not match template-independent v1.0 schema',
        { document: result.errors },
      );
    }
    return result.data;
  }

  private validateIncomingTheme(raw: unknown): ResumeThemeConfig {
    const result = validateResumeThemeConfig(raw);
    if (!result.valid) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'INVALID_THEME_CONFIG',
        'Theme configuration is invalid',
        { themeConfig: result.errors },
      );
    }
    return result.data;
  }

  private async loadOwnedResume(userId: string, resumeId: string) {
    const resume = await this.prisma.resume.findFirst({
      where: { id: resumeId, userId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
        _count: {
          select: { versions: true },
        },
      },
    });
    if (!resume) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'RESUME_NOT_FOUND', 'Resume not found');
    }
    return resume;
  }

  private toDetail(
    resume: Resume & { versions: ResumeVersion[]; _count: { versions: number } },
  ): ResumeDetail<ResumeDocument, ResumeThemeConfig> {
    const locale = this.toLocale(resume.locale);
    const latestVersion = resume.versions[0];
    return {
      ...this.toSummary(resume),
      document: this.resolveDocument(latestVersion?.contentJson, locale),
      themeConfig: this.resolveThemeConfig(resume.themeConfig ?? latestVersion?.themeConfig),
      versionsCount: resume._count.versions,
    };
  }

  private async syncSections(
    tx: Prisma.TransactionClient,
    resumeId: string,
    sections: ResumeSectionMeta[],
  ): Promise<void> {
    await tx.resumeSection.deleteMany({ where: { resumeId } });
    if (sections.length === 0) {
      return;
    }
    await tx.resumeSection.createMany({
      data: sections.map((sec, index) => ({
        resumeId,
        type: SECTION_KEY_TO_PRISMA_TYPE[sec.key] ?? ResumeSectionType.CUSTOM,
        title: sec.label,
        sortOrder: index,
        isVisible: sec.visible,
        customData: {
          sectionId: sec.id,
          key: sec.key,
          ...(sec.customItems ? { customItems: sec.customItems } : {}),
        } as unknown as Prisma.InputJsonValue,
      })),
    });
  }

  private async upsertWorkingVersion(
    tx: Prisma.TransactionClient,
    resumeId: string,
    document: ResumeDocument,
    themeConfig: ResumeThemeConfig,
  ): Promise<ResumeVersion> {
    const latest = await tx.resumeVersion.findFirst({
      where: { resumeId },
      orderBy: { versionNumber: 'desc' },
    });

    if (latest && latest.label === null) {
      return tx.resumeVersion.update({
        where: { id: latest.id },
        data: {
          contentJson: document as unknown as Prisma.InputJsonValue,
          themeConfig: themeConfig as unknown as Prisma.InputJsonValue,
        },
      });
    }

    return tx.resumeVersion.create({
      data: {
        resumeId,
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        label: null,
        contentJson: document as unknown as Prisma.InputJsonValue,
        themeConfig: themeConfig as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async list(userId: string): Promise<ResumeSummary[]> {
    const rows = await this.prisma.resume.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toSummary(row));
  }

  async create(
    userId: string,
    dto: CreateResumeDto,
    meta: RequestMeta,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const locale: ResumeLocale = dto.locale ?? 'en';
    const document = dto.document
      ? this.validateIncomingDocument(dto.document)
      : createEmptyResumeDocument(locale);
    const themeConfig = dto.themeConfig
      ? this.validateIncomingTheme(dto.themeConfig)
      : DEFAULT_RESUME_THEME_CONFIG;
    const title = dto.title ?? (document.basics.name.trim() || 'Untitled Resume');
    const now = new Date();

    const created = await this.prisma.$transaction(async (tx) => {
      const resume = await tx.resume.create({
        data: {
          userId,
          title,
          locale,
          templateId: dto.templateId ?? null,
          themeConfig: themeConfig as unknown as Prisma.InputJsonValue,
          lastAutosavedAt: now,
          versions: {
            create: {
              versionNumber: 1,
              label: null,
              contentJson: document as unknown as Prisma.InputJsonValue,
              themeConfig: themeConfig as unknown as Prisma.InputJsonValue,
            },
          },
        },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          _count: { select: { versions: true } },
        },
      });

      await this.syncSections(tx, resume.id, document.sections);

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'RESUME_CREATED',
          entityType: 'Resume',
          entityId: resume.id,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return resume;
    });

    return this.toDetail(created);
  }

  async getById(
    userId: string,
    resumeId: string,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const resume = await this.loadOwnedResume(userId, resumeId);
    return this.toDetail(resume);
  }

  async update(
    userId: string,
    resumeId: string,
    dto: UpdateResumeDto,
    meta: RequestMeta,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const currentDetail = this.toDetail(existing);

    const nextDocument = dto.document
      ? this.validateIncomingDocument(dto.document)
      : currentDetail.document;
    const nextTheme = dto.themeConfig
      ? this.validateIncomingTheme(dto.themeConfig)
      : currentDetail.themeConfig;
    const nextLocale = dto.locale ?? currentDetail.locale;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.resume.update({
        where: { id: resumeId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.locale !== undefined ? { locale: nextLocale } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.templateId !== undefined ? { templateId: dto.templateId } : {}),
          ...(dto.themeConfig !== undefined
            ? { themeConfig: nextTheme as unknown as Prisma.InputJsonValue }
            : {}),
          ...(dto.document !== undefined || dto.themeConfig !== undefined
            ? { lastAutosavedAt: new Date() }
            : {}),
        },
      });

      if (dto.document !== undefined || dto.themeConfig !== undefined) {
        await this.upsertWorkingVersion(tx, resumeId, nextDocument, nextTheme);
      }
      if (dto.document !== undefined) {
        await this.syncSections(tx, resumeId, nextDocument.sections);
      }

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'RESUME_UPDATED',
          entityType: 'Resume',
          entityId: resumeId,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return tx.resume.findUniqueOrThrow({
        where: { id: resumeId },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          _count: { select: { versions: true } },
        },
      });
    });

    return this.toDetail(updated);
  }

  async remove(userId: string, resumeId: string, meta: RequestMeta): Promise<void> {
    await this.loadOwnedResume(userId, resumeId);
    await this.prisma.$transaction(async (tx) => {
      await tx.resume.delete({ where: { id: resumeId } });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'RESUME_DELETED',
          entityType: 'Resume',
          entityId: resumeId,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
    });
  }

  async autosave(
    userId: string,
    resumeId: string,
    dto: AutosaveResumeDto,
  ): Promise<AutosaveResumeResponse> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const currentDetail = this.toDetail(existing);

    const nextDocument = dto.document
      ? this.validateIncomingDocument(dto.document)
      : currentDetail.document;
    const nextTheme = dto.themeConfig
      ? this.validateIncomingTheme(dto.themeConfig)
      : currentDetail.themeConfig;
    const now = new Date();

    const saved = await this.prisma.$transaction(async (tx) => {
      const resume = await tx.resume.update({
        where: { id: resumeId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
          ...(dto.themeConfig !== undefined
            ? { themeConfig: nextTheme as unknown as Prisma.InputJsonValue }
            : {}),
          lastAutosavedAt: now,
        },
      });

      await this.upsertWorkingVersion(tx, resumeId, nextDocument, nextTheme);
      if (dto.document !== undefined) {
        await this.syncSections(tx, resumeId, nextDocument.sections);
      }
      return resume;
    });

    return {
      id: saved.id,
      title: saved.title,
      locale: this.toLocale(saved.locale),
      lastAutosavedAt: (saved.lastAutosavedAt ?? now).toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  private async persistSectionsChange(
    resumeId: string,
    nextDocument: ResumeDocument,
    themeConfig: ResumeThemeConfig,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.resume.update({
        where: { id: resumeId },
        data: { lastAutosavedAt: new Date() },
      });
      await this.upsertWorkingVersion(tx, resumeId, nextDocument, themeConfig);
      await this.syncSections(tx, resumeId, nextDocument.sections);

      return tx.resume.findUniqueOrThrow({
        where: { id: resumeId },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          _count: { select: { versions: true } },
        },
      });
    });

    return this.toDetail(updated);
  }

  async reorderSections(
    userId: string,
    resumeId: string,
    sectionIds: string[],
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const detail = this.toDetail(existing);
    const byId = new Map(detail.document.sections.map((sec) => [sec.id, sec]));

    if (new Set(sectionIds).size !== sectionIds.length) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'DUPLICATE_SECTION_IDS',
        'sectionIds must not contain duplicates',
      );
    }

    const reordered: ResumeSectionMeta[] = [];
    for (const id of sectionIds) {
      const found = byId.get(id);
      if (!found) {
        throw new CodedHttpException(
          HttpStatus.BAD_REQUEST,
          'SECTION_NOT_FOUND',
          `Unknown sectionId "${id}"`,
        );
      }
      reordered.push(found);
      byId.delete(id);
    }
    for (const remaining of byId.values()) {
      reordered.push(remaining);
    }

    const normalized = reordered.map((sec, index) => ({ ...sec, order: index }));
    return this.persistSectionsChange(
      resumeId,
      { ...detail.document, sections: normalized },
      detail.themeConfig,
    );
  }

  async updateSection(
    userId: string,
    resumeId: string,
    sectionId: string,
    dto: UpdateSectionDto,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const detail = this.toDetail(existing);
    const targetIndex = detail.document.sections.findIndex((sec) => sec.id === sectionId);
    if (targetIndex === -1) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'SECTION_NOT_FOUND', 'Section not found');
    }

    const nextSections = detail.document.sections.map((sec, idx) =>
      idx === targetIndex
        ? {
            ...sec,
            ...(dto.label !== undefined ? { label: dto.label } : {}),
            ...(dto.visible !== undefined ? { visible: dto.visible } : {}),
          }
        : sec,
    );

    return this.persistSectionsChange(
      resumeId,
      { ...detail.document, sections: nextSections },
      detail.themeConfig,
    );
  }

  async duplicateSection(
    userId: string,
    resumeId: string,
    sectionId: string,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const detail = this.toDetail(existing);
    const targetIndex = detail.document.sections.findIndex((sec) => sec.id === sectionId);
    if (targetIndex === -1) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'SECTION_NOT_FOUND', 'Section not found');
    }

    const target = detail.document.sections[targetIndex]!;
    if (target.key !== 'custom') {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'SECTION_NOT_DUPLICABLE',
        'Only custom sections can be duplicated as whole sections',
      );
    }

    const copy: ResumeSectionMeta = {
      ...target,
      id: `sec_custom_${generateOpaqueToken(6)}`,
      label: `${target.label} (Copy)`,
      customItems: target.customItems?.map((item) => ({
        ...item,
        id: `item_${generateOpaqueToken(6)}`,
      })),
    };

    const inserted = [
      ...detail.document.sections.slice(0, targetIndex + 1),
      copy,
      ...detail.document.sections.slice(targetIndex + 1),
    ].map((sec, index) => ({ ...sec, order: index }));

    return this.persistSectionsChange(
      resumeId,
      { ...detail.document, sections: inserted },
      detail.themeConfig,
    );
  }

  async deleteSection(
    userId: string,
    resumeId: string,
    sectionId: string,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const detail = this.toDetail(existing);
    const target = detail.document.sections.find((sec) => sec.id === sectionId);
    if (!target) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'SECTION_NOT_FOUND', 'Section not found');
    }
    if (target.key === 'basics') {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'CORE_SECTION_REQUIRED',
        'Personal details section cannot be deleted',
      );
    }

    const remaining = detail.document.sections
      .filter((sec) => sec.id !== sectionId)
      .map((sec, index) => ({ ...sec, order: index }));

    return this.persistSectionsChange(
      resumeId,
      { ...detail.document, sections: remaining },
      detail.themeConfig,
    );
  }

  async listVersions(userId: string, resumeId: string): Promise<ResumeVersionSummary[]> {
    await this.loadOwnedResume(userId, resumeId);
    const versions = await this.prisma.resumeVersion.findMany({
      where: { resumeId },
      orderBy: { versionNumber: 'desc' },
    });
    return versions.map((v) => this.toVersionSummary(v));
  }

  async saveVersion(
    userId: string,
    resumeId: string,
    label: string | undefined,
    meta: RequestMeta,
  ): Promise<ResumeVersionSummary> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const detail = this.toDetail(existing);

    const created = await this.prisma.$transaction(async (tx) => {
      const latest = await tx.resumeVersion.findFirst({
        where: { resumeId },
        orderBy: { versionNumber: 'desc' },
      });
      const nextNum = (latest?.versionNumber ?? 0) + 1;

      const snapshot = await tx.resumeVersion.create({
        data: {
          resumeId,
          versionNumber: nextNum,
          label: label ?? `Version ${nextNum}`,
          contentJson: detail.document as unknown as Prisma.InputJsonValue,
          themeConfig: detail.themeConfig as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'RESUME_VERSION_SAVED',
          entityType: 'ResumeVersion',
          entityId: snapshot.id,
          metadata: { resumeId, versionNumber: nextNum },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return snapshot;
    });

    return this.toVersionSummary(created);
  }

  async restoreVersion(
    userId: string,
    resumeId: string,
    versionId: string,
    meta: RequestMeta,
  ): Promise<ResumeDetail<ResumeDocument, ResumeThemeConfig>> {
    const existing = await this.loadOwnedResume(userId, resumeId);
    const targetVersion = await this.prisma.resumeVersion.findFirst({
      where: { id: versionId, resumeId },
    });
    if (!targetVersion) {
      throw new CodedHttpException(
        HttpStatus.NOT_FOUND,
        'RESUME_VERSION_NOT_FOUND',
        'Resume version not found',
      );
    }

    const locale = this.toLocale(existing.locale);
    const restoredDoc = this.resolveDocument(targetVersion.contentJson, locale);
    const restoredTheme = this.resolveThemeConfig(
      targetVersion.themeConfig ?? existing.themeConfig,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.resume.update({
        where: { id: resumeId },
        data: {
          locale: restoredDoc.locale,
          themeConfig: restoredTheme as unknown as Prisma.InputJsonValue,
          lastAutosavedAt: new Date(),
        },
      });

      await this.upsertWorkingVersion(tx, resumeId, restoredDoc, restoredTheme);
      await this.syncSections(tx, resumeId, restoredDoc.sections);

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'RESUME_VERSION_RESTORED',
          entityType: 'ResumeVersion',
          entityId: versionId,
          metadata: { resumeId, restoredVersionNumber: targetVersion.versionNumber },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return tx.resume.findUniqueOrThrow({
        where: { id: resumeId },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          _count: { select: { versions: true } },
        },
      });
    });

    return this.toDetail(updated);
  }
}
