import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { PaymentStatus, SubscriptionStatus, UserRole, type Prisma } from '@prisma/client';
import type {
  AdminAuditLogRow,
  AdminOverviewResponse,
  AdminPaymentRow,
  AdminSubscriptionRow,
  AdminTemplateRow,
  AdminUserRow,
  SupportedLocale,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import type { AdminUpdateTemplateDto, AdminUpdateUserDto } from './admin.schemas.js';

@Injectable()
export class AdminService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private mapPaymentRow(
    payment: Prisma.PaymentGetPayload<{
      include: {
        user: { select: { email: true } };
        template: { select: { slug: true } };
      };
    }>,
  ): AdminPaymentRow {
    return {
      id: payment.id,
      provider: payment.provider,
      providerTxnId: payment.providerTxnId,
      purpose: payment.purpose,
      status: payment.status,
      amountCents: payment.amountCents,
      currency: payment.currency,
      templateId: payment.templateId,
      resumeId: payment.resumeId,
      subscriptionId: payment.subscriptionId,
      qrString: payment.khqrPayload,
      expiresAt: payment.expiresAt?.toISOString() ?? null,
      paidAt: payment.paidAt?.toISOString() ?? null,
      createdAt: payment.createdAt.toISOString(),
      userEmail: payment.user.email,
      templateSlug: payment.template?.slug ?? null,
    };
  }

  async getOverview(): Promise<AdminOverviewResponse> {
    const [
      users,
      resumes,
      templates,
      publishedTemplates,
      paidPayments,
      activeSubscriptions,
      revenueAgg,
      pdfExports,
      recentPayments,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.resume.count(),
      this.prisma.template.count(),
      this.prisma.template.count({ where: { isPublished: true } }),
      this.prisma.payment.count({ where: { status: PaymentStatus.PAID } }),
      this.prisma.subscription.count({
        where: { status: SubscriptionStatus.ACTIVE, currentPeriodEnd: { gt: new Date() } },
      }),
      this.prisma.payment.aggregate({
        where: { status: PaymentStatus.PAID },
        _sum: { amountCents: true },
      }),
      this.prisma.download.count(),
      this.prisma.payment.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { email: true } },
          template: { select: { slug: true } },
        },
      }),
    ]);

    return {
      totals: {
        users,
        resumes,
        templates,
        publishedTemplates,
        paidPayments,
        activeSubscriptions,
        revenueCents: revenueAgg._sum.amountCents ?? 0,
        pdfExports,
      },
      recentPayments: recentPayments.map((p) => this.mapPaymentRow(p)),
    };
  }

  async listUsers(search?: string): Promise<AdminUserRow[]> {
    const rows = await this.prisma.user.findMany({
      where: search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { profile: { fullName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        profile: { select: { fullName: true } },
        _count: { select: { resumes: true, payments: true } },
      },
    });

    return rows.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.profile?.fullName ?? null,
      role: u.role,
      emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null,
      deletedAt: u.deletedAt?.toISOString() ?? null,
      resumesCount: u._count.resumes,
      paymentsCount: u._count.payments,
      createdAt: u.createdAt.toISOString(),
    }));
  }

  async updateUserRole(
    actorUserId: string,
    targetUserId: string,
    dto: AdminUpdateUserDto,
    meta: RequestMeta,
  ): Promise<AdminUserRow> {
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        profile: { select: { fullName: true } },
        _count: { select: { resumes: true, payments: true } },
      },
    });
    if (!target || target.deletedAt !== null) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'USER_NOT_FOUND', 'User not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: targetUserId },
        data: { role: dto.role === 'ADMIN' ? UserRole.ADMIN : UserRole.USER },
        include: {
          profile: { select: { fullName: true } },
          _count: { select: { resumes: true, payments: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId,
          action: 'ADMIN_USER_ROLE_UPDATED',
          entityType: 'User',
          entityId: targetUserId,
          metadata: { previousRole: target.role, nextRole: next.role },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return next;
    });

    return {
      id: updated.id,
      email: updated.email,
      fullName: updated.profile?.fullName ?? null,
      role: updated.role,
      emailVerifiedAt: updated.emailVerifiedAt?.toISOString() ?? null,
      deletedAt: updated.deletedAt?.toISOString() ?? null,
      resumesCount: updated._count.resumes,
      paymentsCount: updated._count.payments,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async listTemplates(): Promise<AdminTemplateRow[]> {
    const rows = await this.prisma.template.findMany({
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      include: {
        category: true,
        tags: true,
        versions: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return rows.map((row) => {
      const languages: SupportedLocale[] = [];
      if (row.supportsEnglish) languages.push('en');
      if (row.supportsKhmer) languages.push('km');
      const activeVersion = row.versions[0];

      return {
        id: row.id,
        slug: row.slug,
        nameEn: row.nameEn,
        nameKm: row.nameKm,
        descriptionEn: row.descriptionEn,
        descriptionKm: row.descriptionKm,
        category: row.category
          ? {
              slug: row.category.slug,
              nameEn: row.category.nameEn,
              nameKm: row.category.nameKm,
            }
          : null,
        industry: row.industry,
        jobLevel: row.jobLevel,
        style: row.style,
        columns: row.columns === 2 ? 2 : 1,
        pageTarget: row.recommendedPages === 2 ? 2 : 1,
        atsCompatible: row.isAtsFriendly,
        hasPhoto: row.supportsPhoto,
        languages,
        isPremium: row.isPremium,
        priceCents: row.priceCents,
        isPublished: row.isPublished,
        engineKey: activeVersion?.engineKey ?? row.slug,
        tags: row.tags.map((tag) => tag.slug),
        thumbnailUrl: row.thumbnailUrl,
        layoutConfig:
          activeVersion?.layoutConfig && typeof activeVersion.layoutConfig === 'object'
            ? (activeVersion.layoutConfig as Record<string, unknown>)
            : null,
        updatedAt: row.updatedAt.toISOString(),
      };
    });
  }

  async updateTemplate(
    actorUserId: string,
    templateId: string,
    dto: AdminUpdateTemplateDto,
    meta: RequestMeta,
  ): Promise<AdminTemplateRow> {
    const existing = await this.prisma.template.findUnique({ where: { id: templateId } });
    if (!existing) {
      throw new CodedHttpException(
        HttpStatus.NOT_FOUND,
        'TEMPLATE_NOT_FOUND',
        'Template not found',
      );
    }

    const nextIsPremium = dto.isPremium ?? existing.isPremium;
    const nextPriceCents =
      dto.priceCents !== undefined
        ? dto.priceCents
        : dto.isPremium === false
          ? 0
          : dto.isPremium === true && existing.priceCents === 0
            ? 299
            : existing.priceCents;

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.template.update({
        where: { id: templateId },
        data: {
          ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
          ...(dto.isPremium !== undefined ? { isPremium: nextIsPremium } : {}),
          priceCents: nextPriceCents,
        },
        include: {
          category: true,
          tags: true,
          versions: {
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId,
          action: 'ADMIN_TEMPLATE_UPDATED',
          entityType: 'Template',
          entityId: templateId,
          metadata: {
            isPublished: row.isPublished,
            isPremium: row.isPremium,
            priceCents: row.priceCents,
          },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      return row;
    });

    const languages: SupportedLocale[] = [];
    if (updated.supportsEnglish) languages.push('en');
    if (updated.supportsKhmer) languages.push('km');
    const activeVersion = updated.versions[0];

    return {
      id: updated.id,
      slug: updated.slug,
      nameEn: updated.nameEn,
      nameKm: updated.nameKm,
      descriptionEn: updated.descriptionEn,
      descriptionKm: updated.descriptionKm,
      category: updated.category
        ? {
            slug: updated.category.slug,
            nameEn: updated.category.nameEn,
            nameKm: updated.category.nameKm,
          }
        : null,
      industry: updated.industry,
      jobLevel: updated.jobLevel,
      style: updated.style,
      columns: updated.columns === 2 ? 2 : 1,
      pageTarget: updated.recommendedPages === 2 ? 2 : 1,
      atsCompatible: updated.isAtsFriendly,
      hasPhoto: updated.supportsPhoto,
      languages,
      isPremium: updated.isPremium,
      priceCents: updated.priceCents,
      isPublished: updated.isPublished,
      engineKey: activeVersion?.engineKey ?? updated.slug,
      tags: updated.tags.map((tag) => tag.slug),
      thumbnailUrl: updated.thumbnailUrl,
      layoutConfig:
        activeVersion?.layoutConfig && typeof activeVersion.layoutConfig === 'object'
          ? (activeVersion.layoutConfig as Record<string, unknown>)
          : null,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async listPayments(): Promise<AdminPaymentRow[]> {
    const rows = await this.prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { email: true } },
        template: { select: { slug: true } },
      },
    });
    return rows.map((p) => this.mapPaymentRow(p));
  }

  async listSubscriptions(): Promise<AdminSubscriptionRow[]> {
    const rows = await this.prisma.subscription.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { email: true } },
      },
    });

    return rows.map((s) => ({
      id: s.id,
      planCode: s.planCode,
      status: s.status,
      provider: s.provider,
      currentPeriodStart: s.currentPeriodStart.toISOString(),
      currentPeriodEnd: s.currentPeriodEnd.toISOString(),
      canceledAt: s.canceledAt?.toISOString() ?? null,
      userEmail: s.user.email,
    }));
  }

  async listAuditLogs(): Promise<AdminAuditLogRow[]> {
    const rows = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        actor: { select: { email: true } },
      },
    });

    return rows.map((log) => ({
      id: log.id,
      actorUserId: log.actorUserId,
      actorEmail: log.actor?.email ?? null,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      metadata:
        log.metadata && typeof log.metadata === 'object'
          ? (log.metadata as Record<string, unknown>)
          : null,
      ipAddress: log.ipAddress,
      createdAt: log.createdAt.toISOString(),
    }));
  }
}
