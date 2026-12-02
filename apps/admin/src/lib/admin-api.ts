import type {
  AdminListAuditLogsResponse,
  AdminListPaymentsResponse,
  AdminListSubscriptionsResponse,
  AdminListTemplatesResponse,
  AdminListUsersResponse,
  AdminOverviewResponse,
  AdminTemplateRow,
  AdminUpdateTemplateRequest,
  AdminUpdateUserRequest,
  AdminUserRow,
  AuthMeResponse,
  LoginRequest,
  LoginResponse,
} from '@cv-builder/types';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class AdminApiError extends Error {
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
    throw new AdminApiError(payload.message ?? 'Request failed', response.status, payload.code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const adminAuthApi = {
  me: () => request<AuthMeResponse>('/auth/me'),
  login: (body: LoginRequest) =>
    request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
};

export const adminConsoleApi = {
  overview: () => request<AdminOverviewResponse>('/admin/overview'),
  listUsers: (search?: string) =>
    request<AdminListUsersResponse>(
      search?.trim() ? `/admin/users?search=${encodeURIComponent(search.trim())}` : '/admin/users',
    ),
  updateUser: (id: string, body: AdminUpdateUserRequest) =>
    request<{ user: AdminUserRow }>(`/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listTemplates: () => request<AdminListTemplatesResponse>('/admin/templates'),
  updateTemplate: (id: string, body: AdminUpdateTemplateRequest) =>
    request<{ template: AdminTemplateRow }>(`/admin/templates/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listPayments: () => request<AdminListPaymentsResponse>('/admin/payments'),
  listSubscriptions: () => request<AdminListSubscriptionsResponse>('/admin/subscriptions'),
  listAuditLogs: () => request<AdminListAuditLogsResponse>('/admin/audit-logs'),
};
