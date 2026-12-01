import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { validateResumeDocument } from '@cv-builder/resume-schema';
import type { GuestDraftResponse } from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { hashToken } from '../common/crypto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GuestDraftSaveDto } from '../auth/auth.schemas.js';

@Injectable()
export class GuestDraftService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async saveDraft(dto: GuestDraftSaveDto): Promise<GuestDraftResponse> {
    const validation = validateResumeDocument(dto.document);
    if (!validation.valid) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'INVALID_RESUME_DOCUMENT',
        'Resume document does not match template-independent v1.0 schema',
        { document: validation.errors },
      );
    }

    const guestTokenHash = hashToken(dto.guestToken);
    const title = dto.title ?? (validation.data.basics.name || 'Untitled Resume');
    const locale = dto.locale ?? validation.data.locale;
    const now = new Date();

    const saved = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.resume.findFirst({
        where: { userId: null, guestTokenHash },
        orderBy: { updatedAt: 'desc' },
      });

      if (!existing) {
        return tx.resume.create({
          data: {
            guestTokenHash,
            title,
            locale,
            lastAutosavedAt: now,
            versions: {
              create: {
                versionNumber: 1,
                contentJson: validation.data as unknown as Prisma.InputJsonValue,
              },
            },
          },
        });
      }

      const updated = await tx.resume.update({
        where: { id: existing.id },
        data: {
          title,
          locale,
          lastAutosavedAt: now,
        },
      });

      const latestVersion = await tx.resumeVersion.findFirst({
        where: { resumeId: existing.id },
        orderBy: { versionNumber: 'desc' },
      });

      if (latestVersion) {
        await tx.resumeVersion.update({
          where: { id: latestVersion.id },
          data: { contentJson: validation.data as unknown as Prisma.InputJsonValue },
        });
      } else {
        await tx.resumeVersion.create({
          data: {
            resumeId: existing.id,
            versionNumber: 1,
            contentJson: validation.data as unknown as Prisma.InputJsonValue,
          },
        });
      }

      return updated;
    });

    return {
      id: saved.id,
      title: saved.title,
      locale: saved.locale === 'km' ? 'km' : 'en',
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async getDraft(guestToken: string): Promise<GuestDraftResponse & { document: unknown }> {
    const resume = await this.prisma.resume.findFirst({
      where: { userId: null, guestTokenHash: hashToken(guestToken) },
      orderBy: { updatedAt: 'desc' },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
    });

    if (!resume) {
      throw new CodedHttpException(
        HttpStatus.NOT_FOUND,
        'GUEST_DRAFT_NOT_FOUND',
        'No guest draft found for token',
      );
    }

    return {
      id: resume.id,
      title: resume.title,
      locale: resume.locale === 'km' ? 'km' : 'en',
      updatedAt: resume.updatedAt.toISOString(),
      document: resume.versions[0]?.contentJson ?? null,
    };
  }
}
