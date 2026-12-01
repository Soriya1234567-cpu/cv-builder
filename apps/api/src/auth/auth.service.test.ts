import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '../common/crypto.js';
import { CodedHttpException } from '../common/api-exception.js';
import { AuthService } from './auth.service.js';

describe('crypto helpers', () => {
  it('hashes and verifies passwords in constant time', async () => {
    const stored = await hashPassword('StrongPass123!');
    assert.ok(stored.startsWith('scrypt$'));
    assert.equal(await verifyPassword('StrongPass123!', stored), true);
    assert.equal(await verifyPassword('WrongPass123!', stored), false);
  });

  it('produces deterministic sha256 token hashes', () => {
    const raw = generateOpaqueToken();
    assert.equal(hashToken(raw), hashToken(raw));
    assert.equal(hashToken(raw).length, 64);
  });
});

describe('AuthService', () => {
  function createServiceHarness() {
    const calls = {
      verificationEmails: [] as Array<{ email: string; token: string }>,
      resetEmails: [] as Array<{ email: string; token: string }>,
      deletedModels: [] as string[],
      userUpdates: [] as Array<Record<string, unknown>>,
      sessionRevokes: [] as Array<Record<string, unknown>>,
      auditLogs: [] as Array<Record<string, unknown>>,
    };

    const tx = {
      user: {
        create: async ({ data }: { data: { email: string; passwordHash: string } }) => ({
          id: 'user_1',
          email: data.email,
          passwordHash: data.passwordHash,
          googleId: null,
          role: 'USER',
          emailVerifiedAt: null,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          profile: {
            id: 'prof_1',
            userId: 'user_1',
            fullName: 'Sokha Chan',
            email: data.email,
            preferredLocale: 'en',
          },
        }),
        update: async (args: Record<string, unknown>) => {
          calls.userUpdates.push(args);
          return {};
        },
      },
      verificationToken: {
        create: async () => ({ id: 'vt_1' }),
        update: async () => ({ id: 'vt_1' }),
        updateMany: async () => ({ count: 0 }),
        deleteMany: async () => {
          calls.deletedModels.push('verificationToken');
          return { count: 1 };
        },
      },
      session: {
        create: async () => ({ id: 'sess_1' }),
        updateMany: async (args: Record<string, unknown>) => {
          calls.sessionRevokes.push(args);
          return { count: 1 };
        },
        deleteMany: async () => {
          calls.deletedModels.push('session');
          return { count: 1 };
        },
      },
      profile: {
        deleteMany: async () => {
          calls.deletedModels.push('profile');
          return { count: 1 };
        },
      },
      resume: {
        updateMany: async () => ({ count: 1 }),
        deleteMany: async () => {
          calls.deletedModels.push('resume');
          return { count: 1 };
        },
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
      sendEmailVerification: async (email: string, token: string) => {
        calls.verificationEmails.push({ email, token });
      },
      sendPasswordReset: async (email: string, token: string) => {
        calls.resetEmails.push({ email, token });
      },
    };

    const service = new AuthService(prisma as never, mailer as never);
    return { service, prisma, calls };
  }

  it('registers a user, attaches guest drafts, and dispatches verification email', async () => {
    const { service, calls } = createServiceHarness();

    const result = await service.register(
      {
        fullName: 'Sokha Chan',
        email: 'sokha@example.com',
        password: 'Password123!',
        guestToken: 'guest-token-12345',
      },
      { ipAddress: '127.0.0.1' },
    );

    assert.equal(result.code, 'REGISTER_SUCCESS');
    assert.equal(result.attachedGuestResumes, 1);
    assert.equal(result.user.email, 'sokha@example.com');
    assert.equal(calls.verificationEmails.length, 1);
    assert.equal(calls.auditLogs[0]?.action, 'AUTH_REGISTERED');
  });

  it('rejects duplicate active email registration with 409', async () => {
    const { service, prisma } = createServiceHarness();
    prisma.user.findUnique = async () => ({ id: 'user_existing', deletedAt: null });

    await assert.rejects(
      () =>
        service.register(
          {
            fullName: 'Existing',
            email: 'existing@example.com',
            password: 'Password123!',
          },
          {},
        ),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 409,
    );
  });

  it('anonymizes user and deletes sessions, tokens, profile, and resumes on deleteAccount', async () => {
    const { service, calls } = createServiceHarness();

    await service.deleteAccount('user_42', { ipAddress: '127.0.0.1' });

    assert.deepEqual(calls.deletedModels, ['session', 'verificationToken', 'profile', 'resume']);
    const updateData = (calls.userUpdates[0] as { data: Record<string, unknown> }).data;
    assert.equal(updateData.email, 'deleted_user_42@deleted.invalid');
    assert.equal(updateData.googleId, null);
    assert.equal(updateData.passwordHash, null);
    assert.ok(updateData.deletedAt instanceof Date);
    assert.equal(calls.auditLogs[0]?.action, 'ACCOUNT_DELETED');
  });
});
