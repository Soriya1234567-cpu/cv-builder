import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
  type ResumeDocument,
} from '@cv-builder/resume-schema';
import { TEMPLATE_PRESETS } from './presets.js';
import { renderResumeHtml } from './renderer.js';

function createEdgeCaseDocument(locale: 'en' | 'km'): ResumeDocument {
  const doc = createEmptyResumeDocument(locale);
  doc.basics = {
    name:
      locale === 'km'
        ? 'ព្រះរាជាណាចក្រកម្ពុជា សុខា ចាន់ដារា វិសាលបុត្រ'
        : 'Alexandra-Catherine Montgomery-Featherstonehaugh III',
    title:
      locale === 'km'
        ? 'វិស្វករផ្នែកកម្មវិធីជាន់ខ្ពស់ និងស្ថាបត្យករប្រព័ន្ធ'
        : 'Principal Distributed Systems & Full-Stack Platform Architect',
    email: 'very.long.candidate.email.address@sub.enterprise-domain.com.kh',
    phone: '+855 12 345 6789',
    location: locale === 'km' ? 'រាជធានីភ្នំពេញ កម្ពុជា' : 'Phnom Penh, Cambodia',
    website:
      'https://portfolio.example.com/candidates/very-long-unbreakable-slug/projects/2026/khmer-unicode-a4-pdf-validation',
    photoUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  };
  doc.summary =
    locale === 'km'
      ? 'បទពិសោធន៍អភិវឌ្ឍប្រព័ន្ធគ្រប់គ្រងទិន្នន័យ និងសេវាកម្មឌីជីថលសម្រាប់ស្ថាប័នហិរញ្ញវត្ថុ និងអង្គការអន្តរជាតិ។'
      : 'Designed resilient multi-page document pipelines, bilingual Khmer/English web applications, and payment APIs.';

  doc.work = Array.from({ length: 5 }, (_, idx) => ({
    id: `w_${idx + 1}`,
    company: `Enterprise Organization ${idx + 1}`,
    position:
      locale === 'km'
        ? `ប្រធានក្រុមអភិវឌ្ឍន៍ប្រព័ន្ធ ${idx + 1}`
        : `Senior Staff Software Engineer ${idx + 1}`,
    location: 'Phnom Penh',
    startDate: `202${idx}-01`,
    endDate: idx === 0 ? undefined : `202${idx}-12`,
    current: idx === 0,
    summary:
      'Built high-throughput services with strict schema separation, automated regression verification, and A4 PDF rendering.',
    highlights: [
      'Delivered selectable-text PDF rendering with Khmer diacritics and zero clipped subscripts',
      'Maintained 100% content preservation across template switches',
    ],
    technologies: ['TypeScript', 'NestJS', 'Next.js', 'PostgreSQL', 'Playwright'],
  }));

  doc.education = [
    {
      id: 'edu_1',
      institution:
        locale === 'km'
          ? 'សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ'
          : 'Royal University of Phnom Penh',
      degree: 'B.Sc.',
      field: 'Computer Science',
      startDate: '2015-10',
      endDate: '2019-07',
      gpa: '3.9/4.0',
    },
  ];

  doc.skills = Array.from({ length: 24 }, (_, idx) => ({
    id: `sk_${idx + 1}`,
    name: `Skill-${idx + 1}`,
    level: idx % 3 === 0 ? 'Expert' : idx % 3 === 1 ? 'Advanced' : 'Intermediate',
  }));

  doc.projects = [
    {
      id: 'proj_1',
      name: 'Open Khmer Resume Engine',
      role: 'Lead Author',
      url: 'https://github.com/example-org/open-khmer-resume-template-engine-and-a4-pdf-renderer',
      summary: 'Browser-safe HTML/CSS generator for 32 templates.',
      highlights: ['Zero Node built-in dependencies'],
    },
  ];

  doc.languages = [
    { id: 'lang_1', name: 'Khmer', fluency: 'Native' },
    { id: 'lang_2', name: 'English', fluency: 'Fluent' },
  ];

  return doc;
}

describe('template-engine Sprint 6-8 BRD Sections 37-38 QA', () => {
  it('stays 100% browser-safe with zero Node built-in imports in src/', async () => {
    const srcDir = join(process.cwd(), 'src');
    const files = (await readdir(srcDir)).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    assert.ok(files.length >= 2);

    const forbiddenImport = /\bfrom\s+['"](?:node:)?(?:fs|fs\/promises|path|os|child_process|crypto|http|https|net|tls)['"]/;
    for (const file of files) {
      const content = await readFile(join(srcDir, file), 'utf8');
      assert.equal(
        forbiddenImport.test(content),
        false,
        `Browser-unsafe Node import detected in ${file}`,
      );
    }
  });

  it('has unique slugs and engineKeys across the 6 presets with no placeholder text', () => {
    assert.equal(TEMPLATE_PRESETS.length, 6);
    const slugs = new Set(TEMPLATE_PRESETS.map((p) => p.slug));
    const keys = new Set(TEMPLATE_PRESETS.map((p) => p.engineKey));
    assert.equal(slugs.size, TEMPLATE_PRESETS.length);
    assert.equal(keys.size, TEMPLATE_PRESETS.length);

    for (const preset of TEMPLATE_PRESETS) {
      const serialized = JSON.stringify(preset).toLowerCase();
      assert.equal(serialized.includes('lorem ipsum'), false);
      assert.equal(serialized.includes('tbd'), false);
    }
  });

  it('renders every preset under edge cases (Khmer, long URLs, max skills, empty sections, photo/font bounds) without mutating content', () => {
    const enEdge = createEdgeCaseDocument('en');
    const kmEdge = createEdgeCaseDocument('km');
    const enSnapshot = JSON.stringify(enEdge);
    const kmSnapshot = JSON.stringify(kmEdge);

    const skillStyles = ['tags', 'bars', 'dots', 'list'] as const;
    const minFontTheme = mergeResumeThemeConfig({
      typography: { fontSize: 8, headingSize: 12, lineSpacing: 1.0 },
      display: { showPhoto: true, skillStyle: 'bars' },
    });
    const maxFontNoPhotoTheme = mergeResumeThemeConfig({
      typography: { fontSize: 18, headingSize: 32, lineSpacing: 2.0 },
      display: { showPhoto: false, skillStyle: 'dots' },
    });

    for (let i = 0; i < TEMPLATE_PRESETS.length; i += 1) {
      const preset = TEMPLATE_PRESETS[i]!;
      const style = skillStyles[i % skillStyles.length]!;
      const themeOverride = mergeResumeThemeConfig({
        ...DEFAULT_RESUME_THEME_CONFIG,
        display: { ...DEFAULT_RESUME_THEME_CONFIG.display, skillStyle: style },
      });

      const enOut = renderResumeHtml({
        document: enEdge,
        templateKey: preset.slug,
        themeConfig: i % 2 === 0 ? minFontTheme : themeOverride,
      });
      assert.ok(enOut.fullHtml.includes(enEdge.basics.name));
      assert.ok(enOut.fullHtml.includes('https://portfolio.example.com/candidates/very-long-unbreakable-slug'));
      assert.ok(enOut.css.includes('overflow-wrap: anywhere'));
      assert.ok(enOut.css.includes('break-after: avoid'));
      assert.ok(enOut.css.includes('break-inside: avoid'));
      assert.equal(enOut.fullHtml.includes('data-section="certificates"'), false);
      assert.equal(enOut.fullHtml.includes('data-section="awards"'), false);

      const kmOut = renderResumeHtml({
        document: kmEdge,
        templateKey: preset.slug,
        themeConfig: maxFontNoPhotoTheme,
      });
      assert.ok(kmOut.fullHtml.includes('ព្រះរាជាណាចក្រកម្ពុជា'));
      assert.ok(kmOut.fullHtml.includes('lang="km"'));
      assert.ok(kmOut.css.includes('Noto Sans Khmer'));
      assert.equal(kmOut.html.includes('<img class="cvb-photo"'), false);
      assert.ok(kmOut.css.includes('min-height: 0'));
    }

    assert.equal(JSON.stringify(enEdge), enSnapshot);
    assert.equal(JSON.stringify(kmEdge), kmSnapshot);
  });

  it('rejects unsafe image/link schemes and enforces minimum Khmer line-height >= 1.35', () => {
    const doc = createEmptyResumeDocument('km');
    doc.basics.name = 'សុខា';
    doc.basics.photoUrl = 'javascript:alert(1)';
    doc.basics.website = 'data:text/html,<script>alert(1)</script>';

    const out = renderResumeHtml({
      document: doc,
      templateKey: 'corporate-navy',
      themeConfig: { typography: { lineSpacing: 1.0 } },
    });

    assert.equal(out.html.includes('javascript:alert'), false);
    assert.equal(out.html.includes('<script>'), false);
    assert.ok(out.css.includes('line-height: 1.35;'));
  });
});
