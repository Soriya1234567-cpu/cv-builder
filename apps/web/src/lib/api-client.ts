import type { ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';
import type {
  AuthMeResponse,
  AuthUser,
  AutosaveResumeRequest,
  AutosaveResumeResponse,
  BillingEntitlementsResponse,
  CreateCheckoutRequest,
  CreatePdfExportRequest,
  CreateResumeRequest,
  CreateResumeVersionResponse,
  GuestDraftResponse,
  GuestDraftSaveRequest,
  KhqrCheckoutResponse,
  KhqrWebhookAckResponse,
  ListBillingHistoryResponse,
  ListBillingPlansResponse,
  ListResumesResponse,
  ListResumeVersionsResponse,
  ListTemplatesResponse,
  LoginRequest,
  LoginResponse,
  PaymentSummary,
  PdfExportJobResponse,
  RegisterRequest,
  RegisterResponse,
  ReorderSectionsRequest,
  ResumeResponse,
  TemplateDetailResponse,
  TemplateFilterQuery,
  UpdateResumeRequest,
  UpdateSectionRequest,
} from '@cv-builder/types';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export type { AuthUser };

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    let payload: { message?: string; code?: string } = {};
    try {
      payload = (await response.json()) as { message?: string; code?: string };
    } catch {
      payload = {};
    }
    throw new ApiClientError(payload.message ?? 'Request failed', response.status, payload.code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const authApi = {
  me: () => request<AuthMeResponse>('/auth/me'),
  login: (body: LoginRequest) =>
    request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: RegisterRequest) =>
    request<RegisterResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  verifyEmail: (token: string) =>
    request<{ verified: boolean }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
  forgotPassword: (email: string) =>
    request<{ sent: boolean }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (body: { token: string; password: string }) =>
    request<{ reset: boolean }>('/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  deleteAccount: () => request<void>('/auth/account', { method: 'DELETE' }),
};

export const guestDraftApi = {
  get: (guestToken: string) =>
    request<GuestDraftResponse & { document: ResumeDocument | null }>('/resumes/guest-draft', {
      headers: { 'x-guest-token': guestToken },
    }),
  save: (body: GuestDraftSaveRequest) =>
    request<GuestDraftResponse>('/resumes/guest-draft', { method: 'PUT', body: JSON.stringify(body) }),
};

export type TypedResumeResponse = ResumeResponse<ResumeDocument, ResumeThemeConfig>;

export const resumesApi = {
  list: () => request<ListResumesResponse>('/resumes'),
  create: (body: CreateResumeRequest<ResumeDocument, ResumeThemeConfig>) =>
    request<TypedResumeResponse>('/resumes', { method: 'POST', body: JSON.stringify(body) }),
  getById: (id: string) => request<TypedResumeResponse>(`/resumes/${encodeURIComponent(id)}`),
  update: (id: string, body: UpdateResumeRequest<ResumeDocument, ResumeThemeConfig>) =>
    request<TypedResumeResponse>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  remove: (id: string) => request<void>(`/resumes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  autosave: (id: string, body: AutosaveResumeRequest<ResumeDocument, ResumeThemeConfig>) =>
    request<AutosaveResumeResponse>(`/resumes/${encodeURIComponent(id)}/autosave`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  reorderSections: (id: string, body: ReorderSectionsRequest) =>
    request<TypedResumeResponse>(`/resumes/${encodeURIComponent(id)}/sections/reorder`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  updateSection: (id: string, sectionId: string, body: UpdateSectionRequest) =>
    request<TypedResumeResponse>(
      `/resumes/${encodeURIComponent(id)}/sections/${encodeURIComponent(sectionId)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
    ),
  duplicateSection: (id: string, sectionId: string) =>
    request<TypedResumeResponse>(
      `/resumes/${encodeURIComponent(id)}/sections/${encodeURIComponent(sectionId)}/duplicate`,
      { method: 'POST' },
    ),
  deleteSection: (id: string, sectionId: string) =>
    request<TypedResumeResponse>(
      `/resumes/${encodeURIComponent(id)}/sections/${encodeURIComponent(sectionId)}`,
      { method: 'DELETE' },
    ),
  listVersions: (id: string) =>
    request<ListResumeVersionsResponse>(`/resumes/${encodeURIComponent(id)}/versions`),
  saveVersion: (id: string, label?: string) =>
    request<CreateResumeVersionResponse>(`/resumes/${encodeURIComponent(id)}/versions`, {
      method: 'POST',
      body: JSON.stringify({ label }),
    }),
  restoreVersion: (id: string, versionId: string) =>
    request<TypedResumeResponse>(
      `/resumes/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: 'POST' },
    ),
};

function buildTemplateQueryString(query: TemplateFilterQuery): string {
  const params = new URLSearchParams();
  if (query.category) params.set('category', query.category);
  if (query.jobLevel && query.jobLevel !== 'all') params.set('jobLevel', query.jobLevel);
  if (query.columns !== undefined) params.set('columns', String(query.columns));
  if (query.atsCompatible !== undefined) params.set('atsCompatible', String(query.atsCompatible));
  if (query.hasPhoto !== undefined) params.set('hasPhoto', String(query.hasPhoto));
  if (query.pageTarget !== undefined) params.set('pageTarget', String(query.pageTarget));
  if (query.isPremium !== undefined) params.set('isPremium', String(query.isPremium));
  if (query.languages && query.languages.length > 0) params.set('languages', query.languages.join(','));
  if (query.search?.trim()) params.set('search', query.search.trim());
  const str = params.toString();
  return str ? `?${str}` : '';
}

export const templatesApi = {
  list: (query: TemplateFilterQuery = {}) =>
    request<ListTemplatesResponse>(`/templates${buildTemplateQueryString(query)}`),
  getBySlug: (slug: string) =>
    request<TemplateDetailResponse>(`/templates/${encodeURIComponent(slug)}`),
};

export const exportsApi = {
  createPdfExport: (resumeId: string, body: CreatePdfExportRequest = {}) =>
    request<PdfExportJobResponse>(`/resumes/${encodeURIComponent(resumeId)}/export/pdf`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listResumeExports: (resumeId: string) =>
    request<{ exports: PdfExportJobResponse[] }>(`/resumes/${encodeURIComponent(resumeId)}/exports`),
  getExportStatus: (downloadId: string) =>
    request<PdfExportJobResponse>(`/exports/${encodeURIComponent(downloadId)}`),
  getDownloadUrl: (downloadId: string) =>
    `${API_BASE_URL}/exports/${encodeURIComponent(downloadId)}/file`,
};

export const paymentsApi = {
  listPlans: () => request<ListBillingPlansResponse>('/payments/plans'),
  createCheckout: (body: CreateCheckoutRequest) =>
    request<KhqrCheckoutResponse>('/payments/checkout', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getEntitlements: () => request<BillingEntitlementsResponse>('/payments/entitlements'),
  getHistory: () => request<ListBillingHistoryResponse>('/payments/history'),
  getPayment: (id: string) =>
    request<{ payment: PaymentSummary }>(`/payments/${encodeURIComponent(id)}`),
  sandboxConfirm: (id: string, status: 'PAID' | 'FAILED' | 'EXPIRED') =>
    request<KhqrWebhookAckResponse>(`/payments/${encodeURIComponent(id)}/sandbox-confirm`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
};
