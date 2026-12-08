import type { SupportedLocale } from './auth.js';

export type TemplateJobLevel = 'student' | 'entry' | 'mid' | 'senior' | 'executive' | 'all';

export interface TemplateFilterQuery {
  category?: string;
  jobLevel?: TemplateJobLevel;
  columns?: 1 | 2;
  atsCompatible?: boolean;
  hasPhoto?: boolean;
  pageTarget?: 1 | 2;
  languages?: SupportedLocale[];
  isPremium?: boolean;
  search?: string;
}

export interface TemplateCategorySummary {
  slug: string;
  nameEn: string;
  nameKm: string | null;
}

export interface TemplateCatalogItem {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string | null;
  descriptionEn: string | null;
  descriptionKm: string | null;
  category: TemplateCategorySummary | null;
  industry: string;
  jobLevel: string;
  style: string;
  columns: 1 | 2;
  pageTarget: 1 | 2;
  atsCompatible: boolean;
  hasPhoto: boolean;
  languages: SupportedLocale[];
  isPremium: boolean;
  priceCents?: number;
  isPublished: boolean;
  engineKey: string;
  tags: string[];
  thumbnailUrl: string | null;
  layoutConfig: Record<string, unknown> | null;
}

export interface ListTemplatesResponse {
  templates: TemplateCatalogItem[];
  categories: TemplateCategorySummary[];
  total: number;
}

export interface TemplateDetailResponse {
  template: TemplateCatalogItem;
}

export type ExportStatusValue = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface CreatePdfExportRequest {
  templateId?: string | null;
  templateSlug?: string | null;
}

export interface PdfExportJobResponse {
  downloadId: string;
  resumeId: string;
  status: ExportStatusValue;
  jobId: string | null;
  fileUrl: string | null;
  fileSizeBytes: number | null;
  watermarked?: boolean;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}
