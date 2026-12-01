import type { ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';
import type {
  AuthMeResponse,
  AuthUser,
  AutosaveResumeRequest,
  AutosaveResumeResponse,
  CreateResumeRequest,
  CreateResumeVersionResponse,
  GuestDraftResponse,
  GuestDraftSaveRequest,
  ListResumesResponse,
  ListResumeVersionsResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  ReorderSectionsRequest,
  ResumeResponse,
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
