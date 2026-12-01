import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(8).max(128);
const tokenSchema = z.string().trim().min(16).max(256);

export const registerSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email: emailSchema,
  password: passwordSchema,
  guestToken: z.string().trim().min(8).max(256).nullish(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  guestToken: z.string().trim().min(8).max(256).nullish(),
});

export const verifyEmailSchema = z.object({
  token: tokenSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: tokenSchema,
  password: passwordSchema,
});

export const guestDraftSaveSchema = z.object({
  guestToken: z.string().trim().min(8).max(256),
  title: z.string().trim().min(1).max(160).optional(),
  locale: z.enum(['en', 'km']).optional(),
  document: z.record(z.unknown()),
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type GuestDraftSaveDto = z.infer<typeof guestDraftSaveSchema>;
