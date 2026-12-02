import type { UserRole } from './auth.js';
import type { PaymentSummary, SubscriptionSummary } from './payments.js';
import type { TemplateCatalogItem } from './templates.js';

export interface AdminPaymentRow extends PaymentSummary {
  userEmail: string;
  templateSlug: string | null;
}

export interface AdminSubscriptionRow extends SubscriptionSummary {
  userEmail: string;
}

export interface AdminOverviewResponse {
  totals: {
    users: number;
    resumes: number;
    templates: number;
    publishedTemplates: number;
    paidPayments: number;
    activeSubscriptions: number;
    revenueCents: number;
    pdfExports: number;
  };
  recentPayments: AdminPaymentRow[];
}

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string | null;
  role: UserRole;
  emailVerifiedAt: string | null;
  deletedAt: string | null;
  resumesCount: number;
  paymentsCount: number;
  createdAt: string;
}

export interface AdminListUsersResponse {
  users: AdminUserRow[];
}

export interface AdminUpdateUserRequest {
  role: UserRole;
}

export interface AdminTemplateRow extends TemplateCatalogItem {
  priceCents: number;
  updatedAt: string;
}

export interface AdminListTemplatesResponse {
  templates: AdminTemplateRow[];
}

export interface AdminUpdateTemplateRequest {
  isPublished?: boolean;
  isPremium?: boolean;
  priceCents?: number;
}

export interface AdminListPaymentsResponse {
  payments: AdminPaymentRow[];
}

export interface AdminListSubscriptionsResponse {
  subscriptions: AdminSubscriptionRow[];
}

export interface AdminAuditLogRow {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AdminListAuditLogsResponse {
  logs: AdminAuditLogRow[];
}
