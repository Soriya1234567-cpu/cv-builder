import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
} from '@cv-builder/resume-schema';
import { CodedHttpException } from '../common/api-exception.js';
import { ResumesService } from './resumes.service.js';

describe('ResumesService', () => {
  function createHarness() {
    const now = new Date('2026-12-01T10:00:00.000Z');
    const state = {
      resume: {
        id: 'res_1',
        userId: 'user_1',
        guestTokenHash: null as string | null,
        templateId: null as string | null,
        templateVersionId: null as string | null,
        title: 'Backend Engineer CV',
        locale: 'en',
        status: 'DRAFT' as const,
        themeConfig: DEFAULT_RESUME_THEME_CONFIG as unknown,
        lastAutosavedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      versions: [
        {
          id: 'ver_1',
          resumeId: 'res_1',
          versionNumber: 1,
          label: null as string | null,
          contentJson: createEmptyResumeDocument('en') as unknown,
          themeConfig: DEFAULT_RESUME_THEME_CONFIG as unknown,
          createdAt: now,
        },
      ],
      auditActions: [] as string[],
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
      create: async ({
        data,
      }: {
        data: { title: string; locale: string; themeConfig: unknown; versions: { create: { contentJson: unknown; themeConfig: unknown } } };
      }) => {
        state.resume.title = data.title;
        state.resume.locale = data.locale;
        state.resume.themeConfig = data.themeConfig;
        state.versions = [
          {
            id: 'ver_1',
            resumeId: state.resume.id,
            versionNumber: 1,
            label: null,
            contentJson: data.versions.create.contentJson,
            themeConfig: data.versions.create.themeConfig,
            createdAt: new Date(),
          },
        ];
        return {
          ...state.resume,
          versions: state.versions,
          _count: { versions: state.versions.length },
        };
      },
      update: async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(state.resume, data);
        state.resume.updatedAt = new Date();
        return state.resume;
      },
      delete: async () => state.resume,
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
          return { id: 'audit_1' };
        },
      },
    };

    const prisma = {
      ...tx,
      $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
    };

    return {
      service: new ResumesService(prisma as never),
      state,
    };
  }

  it('creates and autosaves resume content with themeConfig separated from contentJson', async () => {
    const { service, state } = createHarness();
    const doc = createEmptyResumeDocument('en');
    doc.basics.name = 'Dara Sok';
    doc.work.push({
      id: 'w1',
      company: 'Phnom Penh Tech',
      position: 'Backend Developer',
      startDate: '2023-05',
      current: true,
      summary: 'Built APIs',
      highlights: ['Reduced latency by 40%'],
      technologies: ['NestJS', 'PostgreSQL'],
    });

    const theme = mergeResumeThemeConfig({ layout: 'two-column', colors: { accent: '#0284c7' } });
    const created = await service.create(
      'user_1',
      { title: 'Dara CV', locale: 'en', document: doc as unknown as Record<string, unknown>, themeConfig: theme as unknown as Record<string, unknown> },
      {},
    );

    assert.equal(created.title, 'Dara CV');
    assert.equal(created.themeConfig.layout, 'two-column');
    assert.deepEqual(created.document.work[0]?.technologies, ['NestJS', 'PostgreSQL']);
    assert.equal('themeConfig' in (created.document as unknown as Record<string, unknown>), false);

    doc.summary = 'Updated summary';
    const saved = await service.autosave('user_1', 'res_1', {
      document: doc as unknown as Record<string, unknown>,
    });
    assert.equal(saved.id, 'res_1');
    assert.equal(state.versions.length, 1);
  });

  it('reorders, renames, hides, duplicates custom sections, and blocks deleting basics', async () => {
    const { service, state } = createHarness();
    const doc = createEmptyResumeDocument('en');
    doc.sections.push({
      id: 'sec_custom_1',
      key: 'custom',
      label: 'Volunteering',
      visible: true,
      order: doc.sections.length,
      customItems: [{ id: 'item_1', title: 'Code Mentor' }],
    });
    state.versions[0]!.contentJson = doc;

    const reordered = await service.reorderSections('user_1', 'res_1', ['sec_custom_1', 'sec_basics']);
    assert.equal(reordered.document.sections[0]?.id, 'sec_custom_1');
    assert.equal(reordered.document.sections[1]?.id, 'sec_basics');

    const renamed = await service.updateSection('user_1', 'res_1', 'sec_summary', {
      label: 'Career Overview',
      visible: false,
    });
    const summarySec = renamed.document.sections.find((s) => s.id === 'sec_summary');
    assert.equal(summarySec?.label, 'Career Overview');
    assert.equal(summarySec?.visible, false);

    const duplicated = await service.duplicateSection('user_1', 'res_1', 'sec_custom_1');
    const customSecs = duplicated.document.sections.filter((s) => s.key === 'custom');
    assert.equal(customSecs.length, 2);
    assert.equal(customSecs[1]?.label, 'Volunteering (Copy)');

    await assert.rejects(
      () => service.deleteSection('user_1', 'res_1', 'sec_basics'),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 400,
    );
  });

  it('saves immutable snapshots and restores earlier versions including locale into a fresh working draft', async () => {
    const { service, state } = createHarness();
    const v1Doc = createEmptyResumeDocument('km');
    v1Doc.summary = 'Original v1 summary';
    state.resume.locale = 'km';
    state.versions[0]!.contentJson = v1Doc;

    const snapshot = await service.saveVersion('user_1', 'res_1', 'Before rewrite', {});
    assert.equal(snapshot.label, 'Before rewrite');

    const v2Doc = createEmptyResumeDocument('en');
    v2Doc.summary = 'Rewritten summary';
    await service.autosave('user_1', 'res_1', {
      locale: 'en',
      document: v2Doc as unknown as Record<string, unknown>,
    });

    const restored = await service.restoreVersion('user_1', 'res_1', snapshot.id, {});
    assert.equal(restored.locale, 'km');
    assert.equal(restored.document.locale, 'km');
    assert.equal(restored.document.summary, 'Original v1 summary');
    assert.equal(state.auditActions.includes('RESUME_VERSION_RESTORED'), true);
  });

  it('enforces resume ownership with 404 for another user', async () => {
    const { service } = createHarness();
    await assert.rejects(
      () => service.getById('other_user', 'res_1'),
      (err: unknown) => err instanceof CodedHttpException && err.getStatus() === 404,
    );
  });
});
