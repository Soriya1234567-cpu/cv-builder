import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument } from '@cv-builder/resume-schema';
import { TEMPLATE_PRESETS } from './presets.js';
import { renderResumeHtml } from './renderer.js';

describe('template-engine', () => {
  it('ships the 6 user-uploaded presets and renders every preset in English and Khmer without losing data', () => {
    assert.equal(TEMPLATE_PRESETS.length, 6);
    assert.deepEqual(
      TEMPLATE_PRESETS.map((p) => p.slug),
      [
        'corporate-navy',
        'phnom-penh-modern',
        'first-career-grid',
        'chaktomuk-creative',
        'intern-spotlight',
        'hospitality-welcome',
      ],
    );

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

    const rendered = renderResumeHtml({ document: doc, templateKey: 'corporate-navy' });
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

  it('renders structurally distinct layouts across the 6 visual archetypes', () => {
    const doc = createEmptyResumeDocument('en');
    doc.basics.name = 'Estelle Darcy';
    doc.basics.title = 'Marketing Director';
    doc.basics.email = 'estelle@example.com';
    doc.basics.photoUrl = 'https://example.com/photo.jpg';
    doc.summary = 'Experienced leader driving brand growth.';
    doc.work.push({
      id: 'w1',
      company: 'Borcelle Studio',
      position: 'Marketing Manager',
      startDate: '2022',
      current: true,
      summary: 'Led cross-channel campaigns.',
      highlights: ['Increased conversion by 35%'],
    });
    doc.skills.push({ id: 's1', name: 'Brand Strategy', level: 'Expert' });

    const navyTimeline = renderResumeHtml({ document: doc, templateKey: 'corporate-navy' });
    assert.ok(navyTimeline.html.includes('cvb-bleed'));
    assert.ok(navyTimeline.html.includes('cvb-name-split-weight'));
    assert.ok(navyTimeline.html.includes('cvb-timeline-item'));

    const bannerOverlap = renderResumeHtml({ document: doc, templateKey: 'phnom-penh-modern' });
    assert.ok(bannerOverlap.html.includes('cvb-banner-layout'));
    assert.ok(bannerOverlap.html.includes('cvb-sidebar-photo-overlap'));
    assert.ok(bannerOverlap.html.includes('cvb-sec-ico'));

    const navyBadges = renderResumeHtml({ document: doc, templateKey: 'first-career-grid' });
    assert.ok(navyBadges.html.includes('cvb-variant-navy-sidebar-badges'));
    assert.ok(navyBadges.html.includes('cvb-sec-ico'));

    const accentDarkHeader = renderResumeHtml({ document: doc, templateKey: 'chaktomuk-creative' });
    assert.ok(accentDarkHeader.html.includes('cvb-header-dark-block'));
    assert.ok(accentDarkHeader.css.includes('#facc15'));

    const sidebarPills = renderResumeHtml({ document: doc, templateKey: 'intern-spotlight' });
    assert.ok(sidebarPills.html.includes('cvb-sidebar-header-block'));
    assert.ok(sidebarPills.html.indexOf('cvb-sidebar-header-block') > sidebarPills.html.indexOf('cvb-sidebar'));
    assert.ok(sidebarPills.css.includes('border-radius: 9999px'));

    const editorialBlush = renderResumeHtml({ document: doc, templateKey: 'hospitality-welcome' });
    assert.ok(editorialBlush.html.includes('cvb-photo-framed-square'));
    assert.ok(editorialBlush.html.includes('cvb-name-editorial-serif'));
    assert.ok(editorialBlush.css.includes('#edd8d8'));
  });

  it('renders a watermark layer only when watermarked is true', () => {
    const doc = createEmptyResumeDocument('en');
    doc.basics.name = 'Sokha Dara';

    const clean = renderResumeHtml({ document: doc, templateKey: 'corporate-navy', watermarked: false });
    assert.equal(clean.html.includes('cvb-watermark-layer'), false);
    assert.equal(clean.html.includes('data-watermarked="true"'), false);

    const watermarked = renderResumeHtml({ document: doc, templateKey: 'corporate-navy', watermarked: true });
    assert.ok(watermarked.html.includes('cvb-watermark-layer'));
    assert.ok(watermarked.html.includes('data-watermarked="true"'));
    assert.ok(watermarked.html.includes('CV BUILDER KH'));
  });
});
