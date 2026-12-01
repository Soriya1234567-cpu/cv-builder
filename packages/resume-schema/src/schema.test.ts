import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument, validateResumeDocument } from './schema.js';

describe('resume-schema v1.0', () => {
  it('creates valid empty documents in English and Khmer', () => {
    const enDoc = createEmptyResumeDocument('en');
    const kmDoc = createEmptyResumeDocument('km');

    assert.equal(validateResumeDocument(enDoc).valid, true);
    assert.equal(validateResumeDocument(kmDoc).valid, true);
    assert.equal(kmDoc.sections[0]?.label, 'ព័ត៌មានផ្ទាល់ខ្លួន');
  });

  it('rejects template-specific fields inside resume content JSON', () => {
    const doc = { ...createEmptyResumeDocument('en'), templateId: 'classic-clean', css: 'body {}' };
    const result = validateResumeDocument(doc);

    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.ok(result.errors.some((err) => err.includes('templateId')));
      assert.ok(result.errors.some((err) => err.includes('css')));
    }
  });
});
