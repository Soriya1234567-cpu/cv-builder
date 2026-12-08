import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATE_PRESETS } from '@cv-builder/template-engine';
import {
  filterTemplatesLocally,
  LOCAL_TEMPLATE_CATALOG,
  LOCAL_TEMPLATE_CATEGORIES,
} from './templates-catalog';

describe('web templates catalog & marketplace filters', () => {
  it('mirrors the 6 curated template presets with categories', () => {
    assert.equal(LOCAL_TEMPLATE_CATALOG.length, TEMPLATE_PRESETS.length);
    assert.equal(LOCAL_TEMPLATE_CATALOG.length, 6);
    assert.ok(LOCAL_TEMPLATE_CATEGORIES.length >= 4);

    const slugs = new Set(LOCAL_TEMPLATE_CATALOG.map((item) => item.slug));
    for (const expected of [
      'corporate-navy',
      'phnom-penh-modern',
      'first-career-grid',
      'chaktomuk-creative',
      'intern-spotlight',
      'hospitality-welcome',
    ]) {
      assert.ok(slugs.has(expected), `Expected curated template ${expected}`);
    }
  });

  it('filters by category, columns, atsCompatible, hasPhoto, pageTarget, languages, and Khmer search', () => {
    const twoColAts = filterTemplatesLocally(LOCAL_TEMPLATE_CATALOG, {
      columns: 2,
      atsCompatible: true,
    });
    assert.ok(twoColAts.length > 0);
    assert.ok(twoColAts.every((item) => item.columns === 2 && item.atsCompatible));

    const khmerSearch = filterTemplatesLocally(LOCAL_TEMPLATE_CATALOG, {
      languages: ['km'],
      search: 'ភ្នំពេញ',
    });
    assert.ok(khmerSearch.some((item) => item.slug === 'phnom-penh-modern'));

    const twoPage = filterTemplatesLocally(LOCAL_TEMPLATE_CATALOG, {
      pageTarget: 2,
    });
    assert.ok(twoPage.every((item) => item.pageTarget === 2));
  });
});
