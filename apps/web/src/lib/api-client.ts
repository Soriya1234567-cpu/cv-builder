export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string | null;
  emailVerifiedAt?: string | null;
}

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
  me: () => request<{ user: AuthUser }>('/auth/me'),
  login: (body: { email: string; password: string; guestToken?: string | null }) =>
    request<{ user: AuthUser }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: { fullName: string; email: string; password: string; guestToken?: string | null }) =>
    request<{ message?: string }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  verifyEmail: (token: string) =>
    request<{ verified: boolean }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
  forgotPassword: (email: string) =>
    request<{ sent: boolean }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (body: { token: string; password: string }) =>
    request<{ reset: boolean }>('/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  deleteAccount: () => request<void>('/auth/account', { method: 'DELETE' }),
};
