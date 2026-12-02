import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
} from '@cv-builder/resume-schema';
import { CodedHttpException } from '../common/api-exception.js';
import {
  autosaveResumeSchema,
  reorderSectionsSchema,
  updateResumeSchema,
  updateSectionSchema,
} from './resumes.schemas.js';
import { ResumesService } from './resumes.service.js';

describe('ResumesService Sprint 3-5 QA', () => {
  function createHarness() {
    const now = new Date('2026-12-01T12:00:00.000Z');
    const state = {
      deletedResumeIds: [] as string[],
      auditActions: [] as string[],
      resume: {
        id: 'res_qa_1',
        userId: 'user_qa_1',
        guestTokenHash: null as string | null,
        templateId: null as string | null,
        templateVersionId: null as string | null,
        title: 'Khmer QA Resume',
        locale: 'km',
        status: 'DRAFT' as const,
        themeConfig: DEFAULT_RESUME_THEME_CONFIG as unknown,
        lastAutosavedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      versions: [
        {
          id: 'ver_1',
          resumeId: 'res_qa_1',
          versionNumber: 1,
          label: null as string | null,
          contentJson: createEmptyResumeDocument('km') as unknown,
          themeConfig: DEFAULT_RESUME_THEME_CONFIG as unknown,
          createdAt: now,
        },
      ],
    };

    const resumeDelegate = {
      findMany: async ({ where }: { where: { userId: string } }) =>
        where.userId === state.resume.userId ? [state.resume] : [],
      findFirst: async ({ where }: { where: { id: string; userId: string } }) => {
        if (where.id !== state.resume.id || where.userId !== state.resume.userId) {
          return null;
        }
        const sorted = [...state.versions].sort((a, b) => b.versionNumber - a.versionNumber);
        return {
          ...state.resume,
          versions: sorted.slice(0, 1),
          _count: { versions: state.versions.length },
        };
      },
      findUniqueOrThrow: async () => {
        const sorted = [...state.versions].sort((a, b) => b.versionNumber - a.versionNumber);
        return {
          ...state.resume,
          versions: sorted.slice(0, 1),
          _count: { versions: state.versions.length },
        };
      },
      update: async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(state.resume, data);
        state.resume.updatedAt = new Date();
        return state.resume;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        state.deletedResumeIds.push(where.id);
        return state.resume;
      },
    };

    const resumeVersionDelegate = {
      findMany: async () => [...state.versions].sort((a, b) => b.versionNumber - a.versionNumber),
      findFirst: async ({ where }: { where: { id?: string; resumeId: string } }) => {
        if (where.id) {
          return state.versions.find((v) => v.id === where.id && v.resumeId === where.resumeId) ?? null;
        }
        return [...state.versions].sort((a, b) => b.versionNumber - a.versionNumber)[0] ?? null;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = state.versions.find((v) => v.id === where.id)!;
        Object.assign(target, data);
        return target;
      },
      create: async ({
        data,
      }: {
        data: { resumeId: string; versionNumber: number; label: string | null; contentJson: unknown; themeConfig: unknown };
      }) => {
        const created = {
          id: `ver_${state.versions.length + 1}`,
          ...data,
          createdAt: new Date(),
        };
        state.versions.push(created);
        return created;
      },
    };

    const tx = {
      resume: resumeDelegate,
      resumeVersion: resumeVersionDelegate,
      resumeSection: {
        deleteMany: async () => ({ count: 0 }),
        createMany: async () => ({ count: 0 }),
      },
      auditLog: {
        create: async ({ data }: { data: { action: string } }) => {
          state.auditActions.push(data.action);
          return { id: 'audit_qa_1' };
        },
      },
    };

    const prisma = {
      ...tx,
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    return { service: new ResumesService(prisma as never), state };
  }

  it('rejects invalid themeConfig and invalid document JSON on update', async () => {
    const { service } = createHarness();

    await assert.rejects(
      () =>
        service.update(
          'user_qa_1',
          'res_qa_1',
          { themeConfig: { ...DEFAULT_RESUME_THEME_CONFIG, colors: { primary: 'invalid', secondary: '#000000', accent: '#111111' } } },
          {},
        ),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'INVALID_THEME_CONFIG',
    );

    await assert.rejects(
      () =>
        service.update(
          'user_qa_1',
          'res_qa_1',
          { document: { ...createEmptyResumeDocument('en'), css: 'body { color: red; }' } },
          {},
        ),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'INVALID_RESUME_DOCUMENT',
    );
  });

  it('updates metadata + themeConfig and deletes owned resume with audit log', async () => {
    const { service, state } = createHarness();
    const updatedTheme = mergeResumeThemeConfig({
      layout: 'two-column',
      display: { showPhoto: false, skillStyle: 'dots' },
    });

    const updated = await service.update(
      'user_qa_1',
      'res_qa_1',
      { title: 'Updated EN Title', locale: 'en', status: 'ACTIVE', themeConfig: updatedTheme as unknown as Record<string, unknown> },
      {},
    );

    assert.equal(updated.title, 'Updated EN Title');
    assert.equal(updated.locale, 'en');
    assert.equal(updated.status, 'ACTIVE');
    assert.equal(updated.themeConfig.layout, 'two-column');
    assert.equal(updated.themeConfig.display.skillStyle, 'dots');

    await assert.rejects(
      () => service.remove('other_user', 'res_qa_1', {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
    );

    await service.remove('user_qa_1', 'res_qa_1', {});
    assert.deepEqual(state.deletedResumeIds, ['res_qa_1']);
    assert.equal(state.auditActions.includes('RESUME_DELETED'), true);
  });

  it('validates section reorder errors, non-custom duplicate rejection, and non-core delete', async () => {
    const { service } = createHarness();

    await assert.rejects(
      () => service.reorderSections('user_qa_1', 'res_qa_1', ['sec_basics', 'sec_basics']),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'DUPLICATE_SECTION_IDS',
    );

    await assert.rejects(
      () => service.reorderSections('user_qa_1', 'res_qa_1', ['sec_missing']),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'SECTION_NOT_FOUND',
    );

    await assert.rejects(
      () => service.duplicateSection('user_qa_1', 'res_qa_1', 'sec_work'),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 400 &&
        (err.getResponse() as { code?: string }).code === 'SECTION_NOT_DUPLICABLE',
    );

    const afterDelete = await service.deleteSection('user_qa_1', 'res_qa_1', 'sec_awards');
    assert.equal(afterDelete.document.sections.some((s) => s.id === 'sec_awards'), false);
    assert.equal(afterDelete.document.sections[0]?.order, 0);
  });

  it('lists versions, syncs locale on restoreVersion, and throws 404 for unknown version', async () => {
    const { service, state } = createHarness();
    const kmDoc = createEmptyResumeDocument('km');
    kmDoc.basics.name = 'សុខា';
    state.versions[0]!.contentJson = kmDoc;

    const snap = await service.saveVersion('user_qa_1', 'res_qa_1', 'Khmer Snapshot', {});
    const enDoc = createEmptyResumeDocument('en');
    enDoc.basics.name = 'Sokha';
    await service.update(
      'user_qa_1',
      'res_qa_1',
      { locale: 'en', document: enDoc as unknown as Record<string, unknown> },
      {},
    );

    const list = await service.listVersions('user_qa_1', 'res_qa_1');
    assert.equal(list.length >= 2, true);

    const restored = await service.restoreVersion('user_qa_1', 'res_qa_1', snap.id, {});
    assert.equal(restored.locale, 'km');
    assert.equal(restored.document.basics.name, 'សុខា');

    await assert.rejects(
      () => service.restoreVersion('user_qa_1', 'res_qa_1', 'ver_missing', {}),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
    );
  });

  it('rejects empty PATCH/autosave/reorder/section payloads in Zod schemas', () => {
    assert.equal(updateResumeSchema.safeParse({}).success, false);
    assert.equal(autosaveResumeSchema.safeParse({}).success, false);
    assert.equal(reorderSectionsSchema.safeParse({ sectionIds: [] }).success, false);
    assert.equal(updateSectionSchema.safeParse({}).success, false);
  });
});
