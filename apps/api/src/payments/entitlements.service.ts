import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { PaymentPurpose, PaymentStatus, SubscriptionStatus } from '@prisma/client';
import type { BillingEntitlementsResponse, SubscriptionSummary } from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const SINGLE_CV_UNLOCK_PRICE_KHR = 2500;
export const SUBSCRIPTION_PRICE_USD_CENTS = 300;
export const DEFAULT_SUBSCRIPTION_CV_LIMIT = 10;

export interface TemplateAccessTarget {
  id: string;
  slug: string;
  isPremium: boolean;
}

export interface ResumeExportAccessResult {
  watermarked: boolean;
  unlockedVia: 'resume' | 'subscription' | 'none';
  subscriptionId: string | null;
}

@Injectable()
export class EntitlementsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private pickActiveSubscription<
    T extends { cvLimit?: number; cvUsed?: number; currentPeriodEnd: Date },
  >(subs: T[]): T | null {
    if (subs.length === 0) return null;
    const withQuota = subs.find((s) => (s.cvUsed ?? 0) < (s.cvLimit ?? DEFAULT_SUBSCRIPTION_CV_LIMIT));
    return withQuota ?? subs[0] ?? null;
  }

  async getUserEntitlements(userId: string): Promise<BillingEntitlementsResponse> {
    const now = new Date();

    const activeSubsQuery = this.prisma.subscription.findMany
      ? this.prisma.subscription.findMany({
          where: {
            userId,
            status: SubscriptionStatus.ACTIVE,
            currentPeriodEnd: { gt: now },
          },
          orderBy: { createdAt: 'desc' },
        })
      : this.prisma.subscription
          .findFirst({
            where: {
              userId,
              status: SubscriptionStatus.ACTIVE,
              currentPeriodEnd: { gt: now },
            },
            orderBy: { currentPeriodEnd: 'desc' },
          })
          .then((row) => (row ? [row] : []));

    const unlockedResumesQuery = this.prisma.resume?.findMany
      ? this.prisma.resume.findMany({
          where: { userId, unlockedAt: { not: null } },
          select: { id: true },
        })
      : Promise.resolve([] as Array<{ id: string }>);

    const [activeSubs, paidPayments, unlockedResumes] = await Promise.all([
      activeSubsQuery,
      this.prisma.payment.findMany({
        where: {
          userId,
          status: PaymentStatus.PAID,
          purpose: {
            in: [PaymentPurpose.TEMPLATE_PURCHASE, PaymentPurpose.EXPORT_PURCHASE],
          },
        },
        include: {
          template: { select: { id: true, slug: true } },
        },
      }),
      unlockedResumesQuery,
    ]);

    const activeSub = this.pickActiveSubscription(activeSubs);
    const unlockedTemplateIdSet = new Set<string>();
    const unlockedTemplateSlugSet = new Set<string>();
    const unlockedResumeIdSet = new Set<string>();

    for (const resume of unlockedResumes) {
      unlockedResumeIdSet.add(resume.id);
    }

    for (const payment of paidPayments) {
      if (payment.purpose === PaymentPurpose.TEMPLATE_PURCHASE && payment.templateId) {
        unlockedTemplateIdSet.add(payment.templateId);
        if (payment.template?.slug) {
          unlockedTemplateSlugSet.add(payment.template.slug);
        }
      }
      if (payment.purpose === PaymentPurpose.EXPORT_PURCHASE && payment.resumeId) {
        unlockedResumeIdSet.add(payment.resumeId);
      }
    }

    const cvLimit = activeSub?.cvLimit ?? DEFAULT_SUBSCRIPTION_CV_LIMIT;
    const cvUsed = activeSub?.cvUsed ?? 0;
    const cvRemaining = Math.max(0, cvLimit - cvUsed);

    const activeSubscription: SubscriptionSummary | null = activeSub
      ? {
          id: activeSub.id,
          planCode: activeSub.planCode,
          status: activeSub.status,
          provider: activeSub.provider,
          cvLimit,
          cvUsed,
          cvRemaining,
          currentPeriodStart: activeSub.currentPeriodStart.toISOString(),
          currentPeriodEnd: activeSub.currentPeriodEnd.toISOString(),
          canceledAt: activeSub.canceledAt?.toISOString() ?? null,
        }
      : null;

    return {
      hasActiveSubscription: Boolean(activeSubscription),
      activeSubscription,
      cvQuota: activeSubscription
        ? {
            limit: cvLimit,
            used: cvUsed,
            remaining: cvRemaining,
          }
        : null,
      exportPriceKhr: SINGLE_CV_UNLOCK_PRICE_KHR,
      subscriptionPriceCents: SUBSCRIPTION_PRICE_USD_CENTS,
      unlockedTemplateIds: [...unlockedTemplateIdSet],
      unlockedTemplateSlugs: [...unlockedTemplateSlugSet],
      unlockedResumeIds: [...unlockedResumeIdSet],
    };
  }

  /**
   * Determines whether a PDF export for `resumeId` should be clean or watermarked.
   * Clean access is granted if the resume was already unlocked (via 2,500 KHR per-CV
   * payment or an earlier subscription slot) or if an active subscription claims 1
   * remaining slot out of its 10-CV quota. Otherwise, returns watermarked: true.
   */
  async resolveOrConsumeExportCleanAccess(
    userId: string,
    resumeId: string,
  ): Promise<ResumeExportAccessResult> {
    const now = new Date();
    const resume = this.prisma.resume?.findFirst
      ? await this.prisma.resume.findFirst({
          where: { id: resumeId, userId },
          select: { id: true, unlockedAt: true, unlockedBySubscriptionId: true },
        })
      : null;

    if (resume?.unlockedAt) {
      return {
        watermarked: false,
        unlockedVia: resume.unlockedBySubscriptionId ? 'subscription' : 'resume',
        subscriptionId: resume.unlockedBySubscriptionId ?? null,
      };
    }

    if (this.prisma.payment?.findFirst) {
      const paidExport = await this.prisma.payment.findFirst({
        where: {
          userId,
          resumeId,
          purpose: PaymentPurpose.EXPORT_PURCHASE,
          status: PaymentStatus.PAID,
        },
        select: { id: true },
      });
      if (paidExport) {
        return { watermarked: false, unlockedVia: 'resume', subscriptionId: null };
      }
    }

    if (!this.prisma.subscription) {
      return { watermarked: true, unlockedVia: 'none', subscriptionId: null };
    }

    const activeSubs = this.prisma.subscription.findMany
      ? await this.prisma.subscription.findMany({
          where: {
            userId,
            status: SubscriptionStatus.ACTIVE,
            currentPeriodEnd: { gt: now },
          },
          orderBy: { createdAt: 'desc' },
        })
      : await this.prisma.subscription
          .findFirst({
            where: {
              userId,
              status: SubscriptionStatus.ACTIVE,
              currentPeriodEnd: { gt: now },
            },
            orderBy: { currentPeriodEnd: 'desc' },
          })
          .then((row) => (row ? [row] : []));

    const eligibleSub = activeSubs.find(
      (s) => (s.cvUsed ?? 0) < (s.cvLimit ?? DEFAULT_SUBSCRIPTION_CV_LIMIT),
    );
    if (!eligibleSub) {
      return { watermarked: true, unlockedVia: 'none', subscriptionId: null };
    }

    const subLimit = eligibleSub.cvLimit ?? DEFAULT_SUBSCRIPTION_CV_LIMIT;
    const claimed = await this.prisma.$transaction(async (tx) => {
      if (tx.subscription?.updateMany) {
        const res = await tx.subscription.updateMany({
          where: {
            id: eligibleSub.id,
            status: SubscriptionStatus.ACTIVE,
            currentPeriodEnd: { gt: now },
            cvUsed: { lt: subLimit },
          },
          data: { cvUsed: { increment: 1 } },
        });
        if (res.count !== 1) {
          return false;
        }
      }

      if (tx.resume?.updateMany) {
        await tx.resume.updateMany({
          where: { id: resumeId, userId, unlockedAt: null },
          data: {
            unlockedAt: now,
            unlockedBySubscriptionId: eligibleSub.id,
          },
        });
      }
      return true;
    });

    if (!claimed) {
      return { watermarked: true, unlockedVia: 'none', subscriptionId: null };
    }

    return {
      watermarked: false,
      unlockedVia: 'subscription',
      subscriptionId: eligibleSub.id,
    };
  }

  /**
   * Blocks PDF export on premium templates unless the user has an active
   * subscription, a PAID one-time template unlock, or a PAID export purchase.
   */
  async assertCanExportTemplate(
    userId: string,
    template: TemplateAccessTarget | null,
    resumeId: string,
  ): Promise<void> {
    if (!template || !template.isPremium) {
      return;
    }

    const entitlements = await this.getUserEntitlements(userId);
    if (entitlements.hasActiveSubscription && (entitlements.cvQuota?.remaining ?? 1) > 0) {
      return;
    }
    if (
      entitlements.unlockedTemplateIds.includes(template.id) ||
      entitlements.unlockedTemplateSlugs.includes(template.slug)
    ) {
      return;
    }
    if (entitlements.unlockedResumeIds.includes(resumeId)) {
      return;
    }

    throw new CodedHttpException(
      HttpStatus.PAYMENT_REQUIRED,
      'PREMIUM_TEMPLATE_PAYMENT_REQUIRED',
      'A paid subscription or template unlock is required to export this premium template',
      {
        templateId: [template.id],
        templateSlug: [template.slug],
      },
    );
  }
}
