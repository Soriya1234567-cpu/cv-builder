import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Prisma, VerificationTokenType, type User, type Profile } from '@prisma/client';
import type {
  AuthUser,
  ForgotPasswordResponse,
  LoginResponse,
  RegisterResponse,
  ResetPasswordResponse,
  VerifyEmailResponse,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '../common/crypto.js';
import { getApiEnv } from '../common/env.js';
import { MailerService } from '../mailer/mailer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto, RegisterDto } from './auth.schemas.js';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface GoogleLoginInput {
  googleId: string;
  email: string;
  fullName?: string | null;
  emailVerified?: boolean;
  guestToken?: string | null;
}

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MailerService) private readonly mailer: MailerService,
  ) {}

  private toAuthUser(user: User, profile?: Profile | null): AuthUser {
    return {
      id: user.id,
      email: user.email,
      fullName: profile?.fullName ?? null,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    };
  }

  private async attachGuestResumes(
    tx: Prisma.TransactionClient,
    userId: string,
    guestToken?: string | null,
  ): Promise<number> {
    if (!guestToken) {
      return 0;
    }
    const result = await tx.resume.updateMany({
      where: {
        userId: null,
        guestTokenHash: hashToken(guestToken),
      },
      data: {
        userId,
        guestTokenHash: null,
      },
    });
    return result.count;
  }

  private async writeAuditLog(
    tx: Prisma.TransactionClient,
    params: {
      actorUserId?: string;
      action: string;
      entityType: string;
      entityId?: string;
      metadata?: Prisma.InputJsonValue;
      meta?: RequestMeta;
    },
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorUserId: params.actorUserId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        metadata: params.metadata,
        ipAddress: params.meta?.ipAddress ?? null,
        userAgent: params.meta?.userAgent ?? null,
      },
    });
  }

  async register(dto: RegisterDto, meta: RequestMeta): Promise<RegisterResponse> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, deletedAt: true },
    });
    if (existing && existing.deletedAt === null) {
      throw new CodedHttpException(
        HttpStatus.CONFLICT,
        'EMAIL_ALREADY_IN_USE',
        'An account with this email already exists',
      );
    }

    const passwordHash = await hashPassword(dto.password);
    const rawVerifyToken = generateOpaqueToken();
    const verifyExpiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          profile: {
            create: {
              fullName: dto.fullName,
              email: dto.email,
              preferredLocale: 'en',
            },
          },
        },
        include: { profile: true },
      });

      await tx.verificationToken.create({
        data: {
          userId: user.id,
          email: user.email,
          tokenHash: hashToken(rawVerifyToken),
          type: VerificationTokenType.EMAIL_VERIFICATION,
          expiresAt: verifyExpiresAt,
        },
      });

      const attachedGuestResumes = await this.attachGuestResumes(tx, user.id, dto.guestToken);

      await this.writeAuditLog(tx, {
        actorUserId: user.id,
        action: 'AUTH_REGISTERED',
        entityType: 'User',
        entityId: user.id,
        metadata: { attachedGuestResumes },
        meta,
      });

      return { user, attachedGuestResumes };
    });

    await this.mailer.sendEmailVerification(created.user.email, rawVerifyToken);

    return {
      message: 'Account created. Please check your email to verify your address.',
      code: 'REGISTER_SUCCESS',
      user: this.toAuthUser(created.user, created.user.profile),
      attachedGuestResumes: created.attachedGuestResumes,
    };
  }

  async login(
    dto: LoginDto,
    meta: RequestMeta,
  ): Promise<{ response: LoginResponse; sessionToken: string; expiresAt: Date }> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { profile: true },
    });

    if (!user || user.deletedAt !== null || !user.passwordHash) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    }

    const env = getApiEnv();
    const sessionToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + env.sessionTtlDays * 24 * 60 * 60 * 1000);

    const attachedGuestResumes = await this.prisma.$transaction(async (tx) => {
      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(sessionToken),
          expiresAt,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      const attached = await this.attachGuestResumes(tx, user.id, dto.guestToken);

      await this.writeAuditLog(tx, {
        actorUserId: user.id,
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        metadata: { attachedGuestResumes: attached },
        meta,
      });

      return attached;
    });

    return {
      sessionToken,
      expiresAt,
      response: {
        user: this.toAuthUser(user, user.profile),
        attachedGuestResumes,
      },
    };
  }

  /**
   * Signs in or registers a user authenticated via Google OpenID Connect and attaches
   * any pending guest resume draft.
   */
  async loginWithGoogle(
    input: GoogleLoginInput,
    meta: RequestMeta,
  ): Promise<{ response: LoginResponse; sessionToken: string; expiresAt: Date }> {
    if (input.emailVerified === false) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'GOOGLE_EMAIL_UNVERIFIED',
        'Google account email must be verified',
      );
    }

    const email = input.email.trim().toLowerCase();
    const fullName = input.fullName?.trim() || email.split('@')[0] || 'User';

    const byGoogleId = await this.prisma.user.findUnique({
      where: { googleId: input.googleId },
      include: { profile: true },
    });
    if (byGoogleId && byGoogleId.deletedAt !== null) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'ACCOUNT_DELETED',
        'Account is no longer active',
      );
    }

    const byEmail = byGoogleId
      ? null
      : await this.prisma.user.findUnique({
          where: { email },
          include: { profile: true },
        });
    if (byEmail && byEmail.deletedAt !== null) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'ACCOUNT_DELETED',
        'Account is no longer active',
      );
    }
    if (byEmail && byEmail.googleId && byEmail.googleId !== input.googleId) {
      throw new CodedHttpException(
        HttpStatus.CONFLICT,
        'GOOGLE_ACCOUNT_MISMATCH',
        'This email is already linked to another Google account',
      );
    }

    const env = getApiEnv();
    const sessionToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + env.sessionTtlDays * 24 * 60 * 60 * 1000);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      let user = byGoogleId ?? byEmail;
      if (!user) {
        user = await tx.user.create({
          data: {
            email,
            googleId: input.googleId,
            emailVerifiedAt: now,
            profile: {
              create: {
                fullName,
                email,
                preferredLocale: 'en',
              },
            },
          },
          include: { profile: true },
        });
      } else if (!user.googleId || !user.emailVerifiedAt) {
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            googleId: user.googleId ?? input.googleId,
            emailVerifiedAt: user.emailVerifiedAt ?? now,
          },
          include: { profile: true },
        });
      }

      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(sessionToken),
          expiresAt,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });

      const attachedGuestResumes = await this.attachGuestResumes(tx, user.id, input.guestToken);

      await this.writeAuditLog(tx, {
        actorUserId: user.id,
        action: 'AUTH_GOOGLE_LOGIN',
        entityType: 'User',
        entityId: user.id,
        metadata: { attachedGuestResumes },
        meta,
      });

      return { user, attachedGuestResumes };
    });

    return {
      sessionToken,
      expiresAt,
      response: {
        user: this.toAuthUser(result.user, result.user.profile),
        attachedGuestResumes: result.attachedGuestResumes,
      },
    };
  }

  async logout(sessionId: string, userId: string, meta: RequestMeta): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await this.writeAuditLog(tx, {
        actorUserId: userId,
        action: 'AUTH_LOGOUT',
        entityType: 'Session',
        entityId: sessionId,
        meta,
      });
    });
  }

  async verifyEmail(rawToken: string, meta: RequestMeta): Promise<VerifyEmailResponse> {
    const token = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true },
    });

    if (
      !token ||
      token.type !== VerificationTokenType.EMAIL_VERIFICATION ||
      token.usedAt !== null ||
      token.expiresAt <= new Date() ||
      token.user.deletedAt !== null
    ) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'VERIFICATION_TOKEN_INVALID',
        'Verification link is invalid or expired',
      );
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.verificationToken.update({
        where: { id: token.id },
        data: { usedAt: now },
      });

      await tx.user.update({
        where: { id: token.userId },
        data: { emailVerifiedAt: token.user.emailVerifiedAt ?? now },
      });

      await this.writeAuditLog(tx, {
        actorUserId: token.userId,
        action: 'AUTH_EMAIL_VERIFIED',
        entityType: 'User',
        entityId: token.userId,
        meta,
      });
    });

    return { verified: true, code: 'EMAIL_VERIFIED' };
  }

  async forgotPassword(email: string, meta: RequestMeta): Promise<ForgotPasswordResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, deletedAt: true },
    });

    if (user && user.deletedAt === null) {
      const rawToken = generateOpaqueToken();
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

      await this.prisma.$transaction(async (tx) => {
        await tx.verificationToken.updateMany({
          where: {
            userId: user.id,
            type: VerificationTokenType.PASSWORD_RESET,
            usedAt: null,
          },
          data: { usedAt: new Date() },
        });

        await tx.verificationToken.create({
          data: {
            userId: user.id,
            email: user.email,
            tokenHash: hashToken(rawToken),
            type: VerificationTokenType.PASSWORD_RESET,
            expiresAt,
          },
        });

        await this.writeAuditLog(tx, {
          actorUserId: user.id,
          action: 'AUTH_PASSWORD_RESET_REQUESTED',
          entityType: 'User',
          entityId: user.id,
          meta,
        });
      });

      await this.mailer.sendPasswordReset(user.email, rawToken);
    }

    return { sent: true, code: 'PASSWORD_RESET_EMAIL_SENT' };
  }

  async resetPassword(
    rawToken: string,
    newPassword: string,
    meta: RequestMeta,
  ): Promise<ResetPasswordResponse> {
    const token = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true },
    });

    if (
      !token ||
      token.type !== VerificationTokenType.PASSWORD_RESET ||
      token.usedAt !== null ||
      token.expiresAt <= new Date() ||
      token.user.deletedAt !== null
    ) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'RESET_TOKEN_INVALID',
        'Password reset link is invalid or expired',
      );
    }

    const passwordHash = await hashPassword(newPassword);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationToken.update({
        where: { id: token.id },
        data: { usedAt: now },
      });

      await tx.user.update({
        where: { id: token.userId },
        data: { passwordHash },
      });

      // Revoke every active session on password reset.
      await tx.session.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await this.writeAuditLog(tx, {
        actorUserId: token.userId,
        action: 'AUTH_PASSWORD_RESET_COMPLETED',
        entityType: 'User',
        entityId: token.userId,
        meta,
      });
    });

    return { reset: true, code: 'PASSWORD_RESET_SUCCESS' };
  }

  /**
   * Soft-deletes and anonymizes the user account while deleting personal profiles,
   * resumes, sessions, and tokens, and preserving billing/audit records.
   */
  async deleteAccount(userId: string, meta: RequestMeta): Promise<void> {
    const now = new Date();
    const anonymizedEmail = `deleted_${userId}@deleted.invalid`;

    await this.prisma.$transaction(async (tx) => {
      await tx.session.deleteMany({ where: { userId } });
      await tx.verificationToken.deleteMany({ where: { userId } });
      await tx.profile.deleteMany({ where: { userId } });
      await tx.resume.deleteMany({ where: { userId } });

      await tx.user.update({
        where: { id: userId },
        data: {
          email: anonymizedEmail,
          googleId: null,
          passwordHash: null,
          deletedAt: now,
        },
      });

      await this.writeAuditLog(tx, {
        actorUserId: userId,
        action: 'ACCOUNT_DELETED',
        entityType: 'User',
        entityId: userId,
        meta,
      });
    });
  }
}
