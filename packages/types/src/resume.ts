import type { SupportedLocale } from './auth.js';

export type ResumeStatusValue = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface ResumeSummary {
  id: string;
  title: string;
  locale: SupportedLocale;
  status: ResumeStatusValue;
  templateId: string | null;
  lastAutosavedAt: string | null;
  unlockedAt?: string | null;
  unlockedBySubscriptionId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeVersionSummary {
  id: string;
  versionNumber: number;
  label: string | null;
  createdAt: string;
}

export interface ResumeDetail<
  TDoc = Record<string, unknown>,
  TTheme = Record<string, unknown>,
> extends ResumeSummary {
  document: TDoc;
  themeConfig: TTheme;
  versionsCount: number;
}

export interface ListResumesResponse {
  resumes: ResumeSummary[];
}

export interface ResumeResponse<
  TDoc = Record<string, unknown>,
  TTheme = Record<string, unknown>,
> {
  resume: ResumeDetail<TDoc, TTheme>;
}

export interface CreateResumeRequest<
  TDoc = Record<string, unknown>,
  TTheme = Record<string, unknown>,
> {
  title?: string;
  locale?: SupportedLocale;
  templateId?: string | null;
  document?: TDoc;
  themeConfig?: TTheme;
}

export interface UpdateResumeRequest<
  TDoc = Record<string, unknown>,
  TTheme = Record<string, unknown>,
> {
  title?: string;
  locale?: SupportedLocale;
  status?: ResumeStatusValue;
  templateId?: string | null;
  document?: TDoc;
  themeConfig?: TTheme;
}

export interface AutosaveResumeRequest<
  TDoc = Record<string, unknown>,
  TTheme = Record<string, unknown>,
> {
  title?: string;
  locale?: SupportedLocale;
  document?: TDoc;
  themeConfig?: TTheme;
}

export interface AutosaveResumeResponse {
  id: string;
  title: string;
  locale: SupportedLocale;
  lastAutosavedAt: string;
  updatedAt: string;
}

export interface ReorderSectionsRequest {
  sectionIds: string[];
}

export interface UpdateSectionRequest {
  label?: string;
  visible?: boolean;
}

export interface ListResumeVersionsResponse {
  versions: ResumeVersionSummary[];
}

export interface SaveResumeVersionRequest {
  label?: string;
}

export interface CreateResumeVersionResponse {
  version: ResumeVersionSummary;
}
