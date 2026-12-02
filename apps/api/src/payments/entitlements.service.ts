import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { PaymentPurpose, PaymentStatus, SubscriptionStatus } from '@prisma/client';
import type { BillingEntitlementsResponse, SubscriptionSummary } from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface TemplateAccessTarget {
  id: string;
  slug: string;
  isPremium: boolean;
}

@Injectable()
export class EntitlementsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getUserEntitlements(userId: string): Promise<BillingEntitlementsResponse> {
    const now = new Date();

    const [activeSub, paidPayments] = await Promise.all([
      this.prisma.subscription.findFirst({
        where: {
          userId,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: { gt: now },
        },
        orderBy: { currentPeriodEnd: 'desc' },
      }),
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
    ]);

    const unlockedTemplateIdSet = new Set<string>();
    const unlockedTemplateSlugSet = new Set<string>();
    const unlockedResumeIdSet = new Set<string>();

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

    const activeSubscription: SubscriptionSummary | null = activeSub
      ? {
          id: activeSub.id,
          planCode: activeSub.planCode,
          status: activeSub.status,
          provider: activeSub.provider,
          currentPeriodStart: activeSub.currentPeriodStart.toISOString(),
          currentPeriodEnd: activeSub.currentPeriodEnd.toISOString(),
          canceledAt: activeSub.canceledAt?.toISOString() ?? null,
        }
      : null;

    return {
      hasActiveSubscription: Boolean(activeSubscription),
      activeSubscription,
      unlockedTemplateIds: [...unlockedTemplateIdSet],
      unlockedTemplateSlugs: [...unlockedTemplateSlugSet],
      unlockedResumeIds: [...unlockedResumeIdSet],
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
    if (entitlements.hasActiveSubscription) {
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
