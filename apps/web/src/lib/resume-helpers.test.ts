import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument, DEFAULT_RESUME_THEME_CONFIG } from '@cv-builder/resume-schema';
import {
  addCustomSection,
  createWorkItem,
  duplicateCustomSection,
  moveArrayItem,
  reorderDocumentSections,
} from './resume-helpers';
import { getRecoveryKey, readRecoverySnapshot, writeRecoverySnapshot } from './recovery-storage';

describe('builder resume helpers & recovery storage', () => {
  it('creates WorkItem with technologies array and moves items cleanly', () => {
    const work = createWorkItem();
    assert.deepEqual(work.technologies, []);

    assert.deepEqual(moveArrayItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
    assert.deepEqual(moveArrayItem(['a', 'b'], -1, 1), ['a', 'b']);
  });

  it('reorders sections, adds localized custom sections, and duplicates only custom sections', () => {
    const kmDoc = createEmptyResumeDocument('km');
    const reordered = reorderDocumentSections(kmDoc.sections, 'sec_skills', 'sec_summary');
    assert.equal(reordered[1]?.id, 'sec_skills');
    assert.equal(reordered[1]?.order, 1);

    const added = addCustomSection(kmDoc, 'km');
    const customSec = added.document.sections.find((s) => s.id === added.sectionId);
    assert.equal(customSec?.label, 'ផ្នែកផ្ទាល់ខ្លួន');
    assert.equal(customSec?.customItems?.length, 1);

    const nonCustomDup = duplicateCustomSection(added.document, 'sec_basics');
    assert.equal(nonCustomDup.newSectionId, null);

    const duplicated = duplicateCustomSection(added.document, added.sectionId);
    assert.ok(duplicated.newSectionId);
    const copy = duplicated.document.sections.find((s) => s.id === duplicated.newSectionId);
    assert.equal(copy?.label, 'ផ្នែកផ្ទាល់ខ្លួន (Copy)');
    assert.notEqual(copy?.customItems?.[0]?.id, customSec?.customItems?.[0]?.id);
  });

  it('writes and reads recovery snapshots via localStorage fallback', async () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    };

    try {
      const key = getRecoveryKey('res_42');
      assert.equal(key, 'resume:res_42');
      assert.equal(getRecoveryKey(null), 'guest');

      const doc = createEmptyResumeDocument('en');
      doc.basics.name = 'Recovery Test';
      await writeRecoverySnapshot({
        key,
        resumeId: 'res_42',
        title: 'Recovery CV',
        document: doc,
        themeConfig: DEFAULT_RESUME_THEME_CONFIG,
        updatedAt: '2026-12-01T12:00:00.000Z',
        pendingSync: true,
      });

      const loaded = await readRecoverySnapshot(key);
      assert.equal(loaded?.title, 'Recovery CV');
      assert.equal(loaded?.pendingSync, true);
      assert.equal(loaded?.document.basics.name, 'Recovery Test');
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
