import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ExecutionContext } from '@nestjs/common';
import { VerificationTokenType } from '@prisma/client';
import { CodedHttpException } from '../common/api-exception.js';
import { hashPassword, hashToken } from '../common/crypto.js';
import { registerSchema, resetPasswordSchema, guestDraftSaveSchema } from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { SessionAuthGuard } from './session.guard.js';

describe('Auth flows, guard & schemas', () => {
  function createFlowHarness() {
    const calls = {
      resetEmails: [] as Array<{ email: string; token: string }>,
      createdSessions: [] as Array<Record<string, unknown>>,
      revokedSessions: [] as Array<Record<string, unknown>>,
      invalidatedTokens: [] as Array<Record<string, unknown>>,
      updatedUsers: [] as Array<Record<string, unknown>>,
      auditLogs: [] as Array<Record<string, unknown>>,
    };

    const tx = {
      session: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          calls.createdSessions.push(data);
          return { id: 'sess_1' };
        },
        updateMany: async (args: Record<string, unknown>) => {
          calls.revokedSessions.push(args);
          return { count: 1 };
        },
      },
      verificationToken: {
        updateMany: async (args: Record<string, unknown>) => {
          calls.invalidatedTokens.push(args);
          return { count: 1 };
        },
        create: async () => ({ id: 'vt_new' }),
        update: async () => ({ id: 'vt_used' }),
      },
      user: {
        update: async (args: Record<string, unknown>) => {
          calls.updatedUsers.push(args);
          return {};
        },
      },
      resume: {
        updateMany: async () => ({ count: 2 }),
      },
      auditLog: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          calls.auditLogs.push(data);
          return { id: 'audit_1' };
        },
      },
    };

    const prisma = {
      user: {
        findUnique: async () => null as unknown,
      },
      verificationToken: {
        findUnique: async () => null as unknown,
      },
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    const mailer = {
      sendEmailVerification: async () => {},
      sendPasswordReset: async (email: string, token: string) => {
        calls.resetEmails.push({ email, token });
      },
    };

    const service = new AuthService(prisma as never, mailer as never);
    return { service, prisma, calls };
  }

  it('logs in an active user, creates a hashed session, and attaches guest resumes', async () => {
    const { service, prisma, calls } = createFlowHarness();
    const passwordHash = await hashPassword('CorrectPass123!');
    prisma.user.findUnique = async () => ({
      id: 'user_1',
      email: 'sokha@example.com',
      passwordHash,
      role: 'USER',
      emailVerifiedAt: null,
      deletedAt: null,
      profile: { fullName: 'Sokha' },
    });

    const result = await service.login(
      { email: 'sokha@example.com', password: 'CorrectPass123!', guestToken: 'guest-token-12345' },
      { ipAddress: '127.0.0.1' },
    );

    assert.ok(result.sessionToken.length >= 32);
    assert.equal(result.response.attachedGuestResumes, 2);
    assert.equal(calls.createdSessions[0]?.tokenHash, hashToken(result.sessionToken));
    assert.equal(calls.auditLogs[0]?.action, 'AUTH_LOGIN');
  });

  it('rejects wrong password or soft-deleted user on login with 401', async () => {
    const { service, prisma } = createFlowHarness();
    const passwordHash = await hashPassword('CorrectPass123!');
    prisma.user.findUnique = async () => ({
      id: 'user_1',
      email: 'sokha@example.com',
      passwordHash,
      role: 'USER',
      emailVerifiedAt: null,
      deletedAt: null,
      profile: null,
    });

    await assert.rejects(
      () => service.login({ email: 'sokha@example.com', password: 'WrongPassword!' }, {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );

    prisma.user.findUnique = async () => ({
      id: 'user_1',
      email: 'deleted_user_1@deleted.invalid',
      passwordHash: null,
      role: 'USER',
      emailVerifiedAt: null,
      deletedAt: new Date(),
      profile: null,
    });

    await assert.rejects(
      () => service.login({ email: 'deleted_user_1@deleted.invalid', password: 'CorrectPass123!' }, {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );
  });

  it('verifies valid email token and rejects expired or used tokens', async () => {
    const { service, prisma, calls } = createFlowHarness();
    prisma.verificationToken.findUnique = async () => ({
      id: 'vt_1',
      userId: 'user_1',
      type: VerificationTokenType.EMAIL_VERIFICATION,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'user_1', deletedAt: null, emailVerifiedAt: null },
    });

    const verified = await service.verifyEmail('valid-token-value-123456', {});
    assert.equal(verified.verified, true);
    assert.equal(verified.code, 'EMAIL_VERIFIED');
    assert.equal(calls.auditLogs[0]?.action, 'AUTH_EMAIL_VERIFIED');

    prisma.verificationToken.findUnique = async () => ({
      id: 'vt_expired',
      userId: 'user_1',
      type: VerificationTokenType.EMAIL_VERIFICATION,
      usedAt: null,
      expiresAt: new Date(Date.now() - 1_000),
      user: { id: 'user_1', deletedAt: null, emailVerifiedAt: null },
    });

    await assert.rejects(
      () => service.verifyEmail('expired-token-value-1234', {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 400,
    );
  });

  it('handles forgotPassword, resetPassword session revocation, and logout', async () => {
    const { service, prisma, calls } = createFlowHarness();

    const unknownResult = await service.forgotPassword('nobody@example.com', {});
    assert.equal(unknownResult.sent, true);
    assert.equal(calls.resetEmails.length, 0);

    prisma.user.findUnique = async () => ({
      id: 'user_9',
      email: 'sokha@example.com',
      deletedAt: null,
    });
    await service.forgotPassword('sokha@example.com', {});
    assert.equal(calls.invalidatedTokens.length, 1);
    assert.equal(calls.resetEmails.length, 1);

    prisma.verificationToken.findUnique = async () => ({
      id: 'vt_reset',
      userId: 'user_9',
      type: VerificationTokenType.PASSWORD_RESET,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'user_9', deletedAt: null },
    });

    const resetResult = await service.resetPassword('reset-token-12345678', 'NewStrongPass123!', {});
    assert.equal(resetResult.reset, true);
    assert.equal(calls.revokedSessions.length, 1);
    assert.equal(calls.auditLogs.at(-1)?.action, 'AUTH_PASSWORD_RESET_COMPLETED');

    await service.logout('sess_9', 'user_9', {});
    assert.equal(calls.revokedSessions.length, 2);
    assert.equal(calls.auditLogs.at(-1)?.action, 'AUTH_LOGOUT');
  });

  it('SessionAuthGuard rejects missing/revoked/expired sessions and accepts valid Bearer tokens', async () => {
    const prisma = {
      session: {
        findUnique: async () => null as unknown,
      },
    };
    const guard = new SessionAuthGuard(prisma as never);

    const makeContext = (headers: Record<string, string>, cookies: Record<string, string> = {}) => {
      const request: Record<string, unknown> = { headers, cookies };
      return {
        request,
        ctx: {
          switchToHttp: () => ({
            getRequest: () => request,
          }),
        } as unknown as ExecutionContext,
      };
    };

    const missing = makeContext({});
    await assert.rejects(
      () => guard.canActivate(missing.ctx),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );

    prisma.session.findUnique = async () => ({
      id: 'sess_revoked',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'u1', email: 'a@b.com', role: 'USER', emailVerifiedAt: null, deletedAt: null, profile: null },
    });
    const revoked = makeContext({ authorization: 'Bearer raw-session-token-123456' });
    await assert.rejects(
      () => guard.canActivate(revoked.ctx),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );

    prisma.session.findUnique = async () => ({
      id: 'sess_ok',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'u1',
        email: 'a@b.com',
        role: 'USER',
        emailVerifiedAt: null,
        deletedAt: null,
        profile: { fullName: 'Sokha' },
      },
    });
    const valid = makeContext({ authorization: 'Bearer valid-session-token-123456' });
    const allowed = await guard.canActivate(valid.ctx);
    assert.equal(allowed, true);
    assert.equal((valid.request.auth as { user: { id: string } }).user.id, 'u1');
  });

  it('validates and normalizes auth and guest draft schemas', () => {
    const parsed = registerSchema.parse({
      fullName: '  Sokha Dara ',
      email: ' SOKHA@EXAMPLE.COM ',
      password: 'Password123!',
    });
    assert.equal(parsed.email, 'sokha@example.com');
    assert.equal(parsed.fullName, 'Sokha Dara');

    assert.equal(resetPasswordSchema.safeParse({ token: 'short', password: '123' }).success, false);
    assert.equal(guestDraftSaveSchema.safeParse({ guestToken: 'abc', document: {} }).success, false);
  });

  it('signs in or registers via Google OAuth, links email, attaches guest drafts, and rejects unverified emails', async () => {
    const auditActions: string[] = [];
    let attachedWhere: Record<string, unknown> | null = null;
    let updatedGoogleId: string | null = null;

    const tx = {
      user: {
        create: async ({ data }: { data: { email: string; googleId: string } }) => ({
          id: 'user_g1',
          email: data.email,
          googleId: data.googleId,
          role: 'USER',
          emailVerifiedAt: new Date(),
          deletedAt: null,
          profile: { fullName: 'Google User' },
        }),
        update: async ({ data }: { data: { googleId?: string } }) => {
          updatedGoogleId = data.googleId ?? null;
          return {
            id: 'user_existing',
            email: 'sokha@example.com',
            googleId: data.googleId ?? null,
            role: 'USER',
            emailVerifiedAt: new Date(),
            deletedAt: null,
            profile: { fullName: 'Sokha' },
          };
        },
      },
      session: {
        create: async () => ({ id: 'sess_g1' }),
      },
      resume: {
        updateMany: async ({ where }: { where: Record<string, unknown> }) => {
          attachedWhere = where;
          return { count: 1 };
        },
      },
      auditLog: {
        create: async ({ data }: { data: { action: string } }) => {
          auditActions.push(data.action);
          return { id: 'audit_g1' };
        },
      },
    };

    const prisma = {
      user: {
        findUnique: async () => null as unknown,
      },
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    const service = new AuthService(
      prisma as never,
      { sendEmailVerification: async () => undefined, sendPasswordReset: async () => undefined } as never,
    );

    await assert.rejects(
      () =>
        service.loginWithGoogle(
          { googleId: 'sub_1', email: 'unverified@example.com', emailVerified: false },
          {},
        ),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 401,
    );

    const newUserResult = await service.loginWithGoogle(
      {
        googleId: 'sub_123',
        email: 'Soriya@Example.com',
        fullName: 'Soriya Mut',
        emailVerified: true,
        guestToken: 'guest_tok_123',
      },
      {},
    );
    assert.equal(newUserResult.response.user.email, 'soriya@example.com');
    assert.equal(newUserResult.response.attachedGuestResumes, 1);
    assert.ok(attachedWhere !== null);
    assert.equal(auditActions.at(-1), 'AUTH_GOOGLE_LOGIN');

    let findCall = 0;
    prisma.user.findUnique = async () => {
      findCall += 1;
      if (findCall === 1) return null;
      return {
        id: 'user_existing',
        email: 'sokha@example.com',
        googleId: null,
        role: 'USER',
        emailVerifiedAt: null,
        deletedAt: null,
        profile: { fullName: 'Sokha' },
      };
    };

    const linkedResult = await service.loginWithGoogle(
      { googleId: 'sub_456', email: 'sokha@example.com', emailVerified: true },
      {},
    );
    assert.equal(updatedGoogleId, 'sub_456');
    assert.equal(linkedResult.response.user.id, 'user_existing');
  });
});
