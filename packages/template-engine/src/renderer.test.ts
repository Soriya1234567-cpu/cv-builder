import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument } from '@cv-builder/resume-schema';
import { TEMPLATE_PRESETS } from './presets.js';
import { renderResumeHtml } from './renderer.js';

describe('template-engine', () => {
  it('ships 30+ presets and renders every preset in English and Khmer without losing data', () => {
    assert.ok(TEMPLATE_PRESETS.length >= 32);

    const enDoc = createEmptyResumeDocument('en');
    enDoc.basics = {
      name: 'Sokha Dara',
      title: 'Full Stack Developer',
      email: 'sokha@example.com',
      phone: '+855 12 345 678',
      location: 'Phnom Penh, Cambodia',
      website: 'https://example.com/very/long/portfolio/url/that/should/wrap/cleanly/in/a4',
    };
    enDoc.summary = 'Experienced developer building bilingual web apps.';
    enDoc.work.push({
      id: 'w1',
      company: 'Angkor Tech',
      position: 'Backend Lead',
      startDate: '2022-01',
      current: true,
      summary: 'Led API architecture.',
      highlights: ['Built A4 PDF pipeline'],
      technologies: ['NestJS', 'Prisma', 'Playwright'],
    });
    enDoc.skills.push({ id: 's1', name: 'TypeScript', level: 'Expert' });

    const kmDoc = createEmptyResumeDocument('km');
    kmDoc.basics.name = 'សុខា តារា';
    kmDoc.basics.title = 'វិស្វករផ្នែកកម្មវិធី';
    kmDoc.summary = 'បទពិសោធន៍អភិវឌ្ឍប្រព័ន្ធគេហទំព័រ និងសេវាកម្មឌីជីថល។';

    for (const preset of TEMPLATE_PRESETS) {
      const enOut = renderResumeHtml({ document: enDoc, templateKey: preset.slug });
      assert.ok(enOut.fullHtml.includes('Sokha Dara'));
      assert.ok(enOut.fullHtml.includes('NestJS'));
      assert.ok(enOut.fullHtml.includes('size: A4'));
      assert.equal(enOut.preset.slug, preset.slug);

      const kmOut = renderResumeHtml({ document: kmDoc, templateKey: preset.slug });
      assert.ok(kmOut.fullHtml.includes('សុខា តារា'));
      assert.ok(kmOut.fullHtml.includes('lang="km"'));
      assert.ok(kmOut.css.includes('Noto Sans Khmer'));
    }
  });

  it('escapes HTML/XSS and omits empty optional sections', () => {
    const doc = createEmptyResumeDocument('en');
    doc.basics.name = '<script>alert("xss")</script>';
    doc.basics.website = 'javascript:alert(1)';

    const rendered = renderResumeHtml({ document: doc, templateKey: 'classic-clean' });
    assert.equal(rendered.html.includes('<script>'), false);
    assert.equal(rendered.html.includes('&lt;script&gt;'), true);
    assert.equal(rendered.html.includes('javascript:alert'), false);
    assert.equal(rendered.html.includes('data-section="work"'), false);
    assert.equal(rendered.html.includes('data-section="projects"'), false);
  });

  it('uses minmax(0, fr) tracks and min-width: 0 on two-column grids to prevent horizontal overflow', () => {
    const doc = createEmptyResumeDocument('en');
    doc.basics.name = 'Test Candidate';
    doc.skills.push({ id: 's1', name: 'TypeScript' });
    doc.summary = 'Testing two-column grid track sizing.';

    const rendered = renderResumeHtml({ document: doc, templateKey: 'phnom-penh-modern' });
    assert.ok(rendered.css.includes('minmax(0, 35fr) minmax(0, 65fr)'));
    assert.ok(rendered.css.includes('.cvb-sidebar, .cvb-main {\n  min-width: 0;\n}'));
  });
});
