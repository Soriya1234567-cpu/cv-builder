import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument } from '@cv-builder/resume-schema';
import { CodedHttpException } from '../common/api-exception.js';
import { hashToken } from '../common/crypto.js';
import { GuestDraftService } from './guest-draft.service.js';

describe('GuestDraftService', () => {
  function createHarness() {
    const state = {
      resumes: [] as Array<{
        id: string;
        userId: string | null;
        guestTokenHash: string | null;
        title: string;
        locale: string;
        updatedAt: Date;
      }>,
      versions: [] as Array<{
        id: string;
        resumeId: string;
        versionNumber: number;
        contentJson: unknown;
      }>,
    };

    const tx = {
      resume: {
        findFirst: async ({ where }: { where: { userId: string | null; guestTokenHash: string } }) =>
          state.resumes.find(
            (r) => r.userId === where.userId && r.guestTokenHash === where.guestTokenHash,
          ) ?? null,
        create: async ({
          data,
        }: {
          data: {
            guestTokenHash: string;
            title: string;
            locale: string;
            versions: { create: { versionNumber: number; contentJson: unknown } };
          };
        }) => {
          const resume = {
            id: `res_${state.resumes.length + 1}`,
            userId: null,
            guestTokenHash: data.guestTokenHash,
            title: data.title,
            locale: data.locale,
            updatedAt: new Date(),
          };
          state.resumes.push(resume);
          state.versions.push({
            id: `ver_${state.versions.length + 1}`,
            resumeId: resume.id,
            versionNumber: data.versions.create.versionNumber,
            contentJson: data.versions.create.contentJson,
          });
          return resume;
        },
        update: async ({ where, data }: { where: { id: string }; data: { title: string; locale: string } }) => {
          const target = state.resumes.find((r) => r.id === where.id);
          if (!target) {
            throw new Error('Resume not found');
          }
          target.title = data.title;
          target.locale = data.locale;
          target.updatedAt = new Date();
          return target;
        },
      },
      resumeVersion: {
        findFirst: async ({ where }: { where: { resumeId: string } }) => {
          const matching = state.versions
            .filter((v) => v.resumeId === where.resumeId)
            .sort((a, b) => b.versionNumber - a.versionNumber);
          return matching[0] ?? null;
        },
        update: async ({ where, data }: { where: { id: string }; data: { contentJson: unknown } }) => {
          const target = state.versions.find((v) => v.id === where.id);
          if (!target) {
            throw new Error('Version not found');
          }
          target.contentJson = data.contentJson;
          return target;
        },
        create: async ({ data }: { data: { resumeId: string; versionNumber: number; contentJson: unknown } }) => {
          const version = {
            id: `ver_${state.versions.length + 1}`,
            resumeId: data.resumeId,
            versionNumber: data.versionNumber,
            contentJson: data.contentJson,
          };
          state.versions.push(version);
          return version;
        },
      },
    };

    const prisma = {
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
      resume: {
        findFirst: async ({ where }: { where: { userId: string | null; guestTokenHash: string } }) => {
          const resume = state.resumes.find(
            (r) => r.userId === where.userId && r.guestTokenHash === where.guestTokenHash,
          );
          if (!resume) {
            return null;
          }
          const versions = state.versions
            .filter((v) => v.resumeId === resume.id)
            .sort((a, b) => b.versionNumber - a.versionNumber);
          return { ...resume, versions };
        },
      },
    };

    return {
      service: new GuestDraftService(prisma as never),
      state,
    };
  }

  it('rejects template-specific fields inside guest draft document JSON', async () => {
    const { service } = createHarness();
    const invalidDoc = {
      ...createEmptyResumeDocument('en'),
      templateId: 'classic-clean',
    };

    await assert.rejects(
      () =>
        service.saveDraft({
          guestToken: 'guest-token-12345',
          document: invalidDoc,
        }),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'INVALID_RESUME_DOCUMENT',
    );
  });

  it('creates and updates a Khmer guest draft with hashed token', async () => {
    const { service, state } = createHarness();
    const kmDoc = createEmptyResumeDocument('km');
    kmDoc.basics.name = 'សុខា តារា';

    const created = await service.saveDraft({
      guestToken: 'guest-token-kh-123',
      locale: 'km',
      document: kmDoc as unknown as Record<string, unknown>,
    });

    assert.equal(created.locale, 'km');
    assert.equal(created.title, 'សុខា តារា');
    assert.equal(state.resumes[0]?.guestTokenHash, hashToken('guest-token-kh-123'));
    assert.equal(state.versions.length, 1);

    kmDoc.basics.title = 'Software Engineer';
    const updated = await service.saveDraft({
      guestToken: 'guest-token-kh-123',
      title: 'Updated Khmer CV',
      locale: 'km',
      document: kmDoc as unknown as Record<string, unknown>,
    });

    assert.equal(updated.id, created.id);
    assert.equal(updated.title, 'Updated Khmer CV');
    assert.equal(state.versions.length, 1);

    const loaded = await service.getDraft('guest-token-kh-123');
    assert.equal(loaded.id, created.id);
    assert.equal((loaded.document as { basics?: { title?: string } }).basics?.title, 'Software Engineer');
  });

  it('throws 404 when requesting an unknown guest draft', async () => {
    const { service } = createHarness();

    await assert.rejects(
      () => service.getDraft('missing-guest-token'),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 404 &&
        (err.getResponse() as { code?: string }).code === 'GUEST_DRAFT_NOT_FOUND',
    );
  });
});
