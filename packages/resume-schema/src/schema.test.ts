import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
  validateResumeDocument,
  validateResumeThemeConfig,
} from './schema.js';

describe('resume-schema v1.0', () => {
  it('creates valid empty documents in English and Khmer', () => {
    const enDoc = createEmptyResumeDocument('en');
    const kmDoc = createEmptyResumeDocument('km');

    assert.equal(validateResumeDocument(enDoc).valid, true);
    assert.equal(validateResumeDocument(kmDoc).valid, true);
    assert.equal(kmDoc.sections[0]?.label, 'ព័ត៌មានផ្ទាល់ខ្លួន');
  });

  it('accepts WorkItem.technologies while rejecting template keys inside content JSON', () => {
    const validDoc = createEmptyResumeDocument('en');
    validDoc.work.push({
      id: 'work_1',
      company: 'Acme KH',
      position: 'Backend Engineer',
      startDate: '2024-01',
      current: true,
      summary: 'Built NestJS APIs',
      highlights: ['Shipped auth'],
      technologies: ['TypeScript', 'NestJS', 'Prisma'],
    });
    assert.equal(validateResumeDocument(validDoc).valid, true);

    const invalidDoc = { ...validDoc, templateId: 'classic-clean', css: 'body {}', themeConfig: {} };
    const result = validateResumeDocument(invalidDoc);

    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.ok(result.errors.some((err) => err.includes('templateId')));
      assert.ok(result.errors.some((err) => err.includes('css')));
      assert.ok(result.errors.some((err) => err.includes('themeConfig')));
    }
  });

  it('validates and merges ResumeThemeConfig defaults cleanly', () => {
    assert.equal(validateResumeThemeConfig(DEFAULT_RESUME_THEME_CONFIG).valid, true);

    const merged = mergeResumeThemeConfig({
      layout: 'two-column',
      colors: { accent: '#2563eb' },
      display: { showPhoto: false, skillStyle: 'bars' },
    });
    assert.equal(validateResumeThemeConfig(merged).valid, true);
    assert.equal(merged.layout, 'two-column');
    assert.equal(merged.colors.accent, '#2563eb');
    assert.equal(merged.colors.primary, DEFAULT_RESUME_THEME_CONFIG.colors.primary);
    assert.equal(merged.display.showPhoto, false);
    assert.equal(merged.display.skillStyle, 'bars');

    const badTheme = {
      ...DEFAULT_RESUME_THEME_CONFIG,
      colors: { ...DEFAULT_RESUME_THEME_CONFIG.colors, primary: 'red' },
    };
    assert.equal(validateResumeThemeConfig(badTheme).valid, false);
  });
});
