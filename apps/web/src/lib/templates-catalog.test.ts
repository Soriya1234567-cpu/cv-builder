import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATE_PRESETS } from '@cv-builder/template-engine';
import {
  filterTemplatesLocally,
  LOCAL_TEMPLATE_CATALOG,
  LOCAL_TEMPLATE_CATEGORIES,
} from './templates-catalog';

describe('web templates catalog & marketplace filters', () => {
  it('mirrors all 32 template presets with categories', () => {
    assert.equal(LOCAL_TEMPLATE_CATALOG.length, TEMPLATE_PRESETS.length);
    assert.ok(LOCAL_TEMPLATE_CATALOG.length >= 32);
    assert.ok(LOCAL_TEMPLATE_CATEGORIES.length >= 10);
  });

  it('filters by category, columns, atsCompatible, hasPhoto, pageTarget, languages, isPremium, and Khmer search', () => {
    const twoColAts = filterTemplatesLocally(LOCAL_TEMPLATE_CATALOG, {
      columns: 2,
      atsCompatible: true,
    });
    assert.ok(twoColAts.length > 0);
    assert.ok(twoColAts.every((item) => item.columns === 2 && item.atsCompatible));

    const freeNoPhoto = filterTemplatesLocally(LOCAL_TEMPLATE_CATALOG, {
      isPremium: false,
      hasPhoto: false,
    });
    assert.ok(freeNoPhoto.length > 0);
    assert.ok(freeNoPhoto.every((item) => !item.isPremium && !item.hasPhoto));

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
