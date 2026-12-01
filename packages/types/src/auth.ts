export type UserRole = 'USER' | 'ADMIN';

export type SupportedLocale = 'en' | 'km';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
  role: UserRole;
  emailVerifiedAt: string | null;
}

export interface ApiErrorPayload {
  message: string;
  code?: string;
  statusCode?: number;
  details?: Record<string, string[]>;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  guestToken?: string | null;
}

export interface RegisterResponse {
  message: string;
  code: string;
  user: AuthUser;
  attachedGuestResumes: number;
}

export interface LoginRequest {
  email: string;
  password: string;
  guestToken?: string | null;
}

export interface LoginResponse {
  user: AuthUser;
  attachedGuestResumes: number;
}

export interface AuthMeResponse {
  user: AuthUser;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface VerifyEmailResponse {
  verified: boolean;
  code: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  sent: boolean;
  code: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface ResetPasswordResponse {
  reset: boolean;
  code: string;
}

export interface DeleteAccountResponse {
  deleted: boolean;
  code: string;
}

export interface GuestDraftSaveRequest {
  guestToken: string;
  title?: string;
  locale?: SupportedLocale;
  document: Record<string, unknown>;
}

export interface GuestDraftResponse {
  id: string;
  title: string;
  locale: SupportedLocale;
  updatedAt: string;
}
