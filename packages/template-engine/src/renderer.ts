import type {
  PartialResumeThemeConfig,
  ResumeDocument,
  ResumeSectionMeta,
  ResumeThemeConfig,
} from '@cv-builder/resume-schema';
import {
  getPresetDefaultLocaleStrings,
  getTemplatePreset,
  resolveTemplateTheme,
  type TemplatePreset,
} from './presets.js';

export interface RenderResumeInput {
  document: ResumeDocument;
  templateKey?: string | null;
  themeConfig?: PartialResumeThemeConfig | ResumeThemeConfig;
  /** Includes Google Fonts link for web/PDF rendering (safe fallback to local Khmer/system fonts offline). */
  includeFontLinks?: boolean;
}

export interface RenderedResumeOutput {
  html: string;
  css: string;
  fullHtml: string;
  preset: TemplatePreset;
  theme: ResumeThemeConfig;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string | undefined | null): string {
  if (!value) return '';
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

function sanitizeLinkUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function sanitizeImageUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function renderDateRange(start?: string, end?: string, isCurrent?: boolean, presentLabel = 'Present'): string {
  const s = start?.trim() ?? '';
  const e = isCurrent ? presentLabel : end?.trim() ?? '';
  if (!s && !e) return '';
  if (s && e) return `${escapeHtml(s)} – ${escapeHtml(e)}`;
  return escapeHtml(s || e);
}

function skillLevelToPercent(level?: string): number {
  const normalized = (level ?? '').trim().toLowerCase();
  if (normalized.includes('expert') || normalized.includes('native')) return 95;
  if (normalized.includes('advanced') || normalized.includes('fluent')) return 80;
  if (normalized.includes('intermediate') || normalized.includes('conversational')) return 60;
  if (normalized.includes('beginner') || normalized.includes('basic')) return 35;
  return 75;
}

function renderSectionHeading(label: string): string {
  return `<h2 class="cvb-section-title">${escapeHtml(label)}</h2>`;
}

function renderSkillsBody(doc: ResumeDocument, theme: ResumeThemeConfig): string {
  if (doc.skills.length === 0) return '';
  const style = theme.display.skillStyle;

  if (style === 'tags') {
    return `<div class="cvb-skill-tags">${doc.skills
      .map(
        (skill) =>
          `<span class="cvb-tag">${escapeHtml(skill.name)}${skill.level ? ` <em class="cvb-tag-lvl">(${escapeHtml(skill.level)})</em>` : ''}</span>`,
      )
      .join('')}</div>`;
  }

  if (style === 'bars') {
    return `<div class="cvb-skill-bars">${doc.skills
      .map((skill) => {
        const pct = skillLevelToPercent(skill.level);
        return `<div class="cvb-skill-bar-row">
          <div class="cvb-skill-bar-label"><span>${escapeHtml(skill.name)}</span>${skill.level ? `<span class="cvb-muted">${escapeHtml(skill.level)}</span>` : ''}</div>
          <div class="cvb-bar-track"><div class="cvb-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join('')}</div>`;
  }

  if (style === 'dots') {
    return `<div class="cvb-skill-dots">${doc.skills
      .map((skill) => {
        const filled = Math.max(1, Math.min(5, Math.round(skillLevelToPercent(skill.level) / 20)));
        const dots = Array.from({ length: 5 }, (_, idx) =>
          `<span class="cvb-dot ${idx < filled ? 'cvb-dot-on' : ''}"></span>`,
        ).join('');
        return `<div class="cvb-skill-dot-row"><span>${escapeHtml(skill.name)}</span><span class="cvb-dots">${dots}</span></div>`;
      })
      .join('')}</div>`;
  }

  return `<ul class="cvb-skill-list">${doc.skills
    .map(
      (skill) =>
        `<li><strong>${escapeHtml(skill.name)}</strong>${skill.level ? ` — <span class="cvb-muted">${escapeHtml(skill.level)}</span>` : ''}</li>`,
    )
    .join('')}</ul>`;
}

function renderSectionContent(
  sec: ResumeSectionMeta,
  doc: ResumeDocument,
  theme: ResumeThemeConfig,
): string {
  const strings = getPresetDefaultLocaleStrings(doc.locale);

  switch (sec.key) {
    case 'basics':
      return '';
    case 'summary': {
      const text = doc.summary.trim();
      if (!text) return '';
      return `<section class="cvb-section" data-section="summary">
        ${renderSectionHeading(sec.label)}
        <p class="cvb-summary">${escapeHtml(text)}</p>
      </section>`;
    }
    case 'work': {
      if (doc.work.length === 0) return '';
      const items = doc.work
        .map((item) => {
          const range = renderDateRange(item.startDate, item.endDate, item.current, strings.presentLabel);
          const highlights =
            item.highlights.length > 0
              ? `<ul class="cvb-bullets">${item.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
              : '';
          const techs =
            item.technologies && item.technologies.length > 0
              ? `<div class="cvb-tech-row"><span class="cvb-muted">${escapeHtml(strings.technologiesLabel)}:</span> ${item.technologies
                  .map((t) => `<span class="cvb-tech-chip">${escapeHtml(t)}</span>`)
                  .join('')}</div>`
              : '';
          return `<article class="cvb-entry">
            <div class="cvb-entry-head">
              <div>
                <h3 class="cvb-entry-title">${escapeHtml(item.position)}</h3>
                <div class="cvb-entry-sub">${escapeHtml(item.company)}${item.location ? ` · ${escapeHtml(item.location)}` : ''}</div>
              </div>
              ${range ? `<div class="cvb-entry-date">${range}</div>` : ''}
            </div>
            ${item.summary.trim() ? `<p class="cvb-entry-desc">${escapeHtml(item.summary)}</p>` : ''}
            ${highlights}
            ${techs}
          </article>`;
        })
        .join('');
      return `<section class="cvb-section" data-section="work">
        ${renderSectionHeading(sec.label)}
        ${items}
      </section>`;
    }
    case 'education': {
      if (doc.education.length === 0) return '';
      const items = doc.education
        .map((item) => {
          const range = renderDateRange(item.startDate, item.endDate, false, strings.presentLabel);
          const degreeLine = [item.degree, item.field].filter((v) => v && v.trim()).join(' · ');
          return `<article class="cvb-entry">
            <div class="cvb-entry-head">
              <div>
                <h3 class="cvb-entry-title">${escapeHtml(item.institution)}</h3>
                ${degreeLine ? `<div class="cvb-entry-sub">${escapeHtml(degreeLine)}${item.gpa ? ` · ${escapeHtml(strings.gpaLabel)}: ${escapeHtml(item.gpa)}` : ''}</div>` : ''}
              </div>
              ${range ? `<div class="cvb-entry-date">${range}</div>` : ''}
            </div>
            ${item.summary?.trim() ? `<p class="cvb-entry-desc">${escapeHtml(item.summary)}</p>` : ''}
          </article>`;
        })
        .join('');
      return `<section class="cvb-section" data-section="education">
        ${renderSectionHeading(sec.label)}
        ${items}
      </section>`;
    }
    case 'skills': {
      const body = renderSkillsBody(doc, theme);
      if (!body) return '';
      return `<section class="cvb-section" data-section="skills">
        ${renderSectionHeading(sec.label)}
        ${body}
      </section>`;
    }
    case 'projects': {
      if (doc.projects.length === 0) return '';
      const items = doc.projects
        .map((proj) => {
          const range = renderDateRange(proj.startDate, proj.endDate, false, strings.presentLabel);
          const link = sanitizeLinkUrl(proj.url);
          const highlights =
            proj.highlights.length > 0
              ? `<ul class="cvb-bullets">${proj.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
              : '';
          return `<article class="cvb-entry">
            <div class="cvb-entry-head">
              <div>
                <h3 class="cvb-entry-title">${escapeHtml(proj.name)}${proj.role ? ` <span class="cvb-muted">(${escapeHtml(proj.role)})</span>` : ''}</h3>
                ${link ? `<div class="cvb-entry-link"><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></div>` : ''}
              </div>
              ${range ? `<div class="cvb-entry-date">${range}</div>` : ''}
            </div>
            ${proj.summary.trim() ? `<p class="cvb-entry-desc">${escapeHtml(proj.summary)}</p>` : ''}
            ${highlights}
          </article>`;
        })
        .join('');
      return `<section class="cvb-section" data-section="projects">
        ${renderSectionHeading(sec.label)}
        ${items}
      </section>`;
    }
    case 'certificates': {
      if (doc.certificates.length === 0) return '';
      const items = doc.certificates
        .map((cert) => {
          const link = sanitizeLinkUrl(cert.url);
          return `<article class="cvb-entry cvb-entry-compact">
            <div class="cvb-entry-head">
              <div>
                <h3 class="cvb-entry-title">${escapeHtml(cert.name)}</h3>
                <div class="cvb-entry-sub">${escapeHtml(cert.issuer)}${link ? ` · <a href="${escapeHtml(link)}">${escapeHtml(link)}</a>` : ''}</div>
              </div>
              ${cert.date ? `<div class="cvb-entry-date">${escapeHtml(cert.date)}</div>` : ''}
            </div>
          </article>`;
        })
        .join('');
      return `<section class="cvb-section" data-section="certificates">
        ${renderSectionHeading(sec.label)}
        ${items}
      </section>`;
    }
    case 'languages': {
      if (doc.languages.length === 0) return '';
      return `<section class="cvb-section" data-section="languages">
        ${renderSectionHeading(sec.label)}
        <ul class="cvb-lang-list">${doc.languages
          .map(
            (lang) =>
              `<li><span>${escapeHtml(lang.name)}</span>${lang.fluency ? `<span class="cvb-muted">${escapeHtml(lang.fluency)}</span>` : ''}</li>`,
          )
          .join('')}</ul>
      </section>`;
    }
    case 'awards': {
      if (doc.awards.length === 0) return '';
      const items = doc.awards
        .map(
          (award) => `<article class="cvb-entry cvb-entry-compact">
            <div class="cvb-entry-head">
              <div>
                <h3 class="cvb-entry-title">${escapeHtml(award.title)}</h3>
                ${award.issuer ? `<div class="cvb-entry-sub">${escapeHtml(award.issuer)}</div>` : ''}
              </div>
              ${award.date ? `<div class="cvb-entry-date">${escapeHtml(award.date)}</div>` : ''}
            </div>
            ${award.summary?.trim() ? `<p class="cvb-entry-desc">${escapeHtml(award.summary)}</p>` : ''}
          </article>`,
        )
        .join('');
      return `<section class="cvb-section" data-section="awards">
        ${renderSectionHeading(sec.label)}
        ${items}
      </section>`;
    }
    case 'custom': {
      const items = sec.customItems ?? [];
      if (items.length === 0) return '';
      return `<section class="cvb-section" data-section="custom">
        ${renderSectionHeading(sec.label)}
        ${items
          .map(
            (item) => `<article class="cvb-entry cvb-entry-compact">
              <div class="cvb-entry-head">
                <div>
                  <h3 class="cvb-entry-title">${escapeHtml(item.title)}</h3>
                  ${item.subtitle ? `<div class="cvb-entry-sub">${escapeHtml(item.subtitle)}</div>` : ''}
                </div>
                ${item.date ? `<div class="cvb-entry-date">${escapeHtml(item.date)}</div>` : ''}
              </div>
              ${item.summary?.trim() ? `<p class="cvb-entry-desc">${escapeHtml(item.summary)}</p>` : ''}
            </article>`,
          )
          .join('')}
      </section>`;
    }
  }
}

function renderHeader(doc: ResumeDocument, preset: TemplatePreset, theme: ResumeThemeConfig): string {
  const { basics } = doc;
  const photo = theme.display.showPhoto ? sanitizeImageUrl(basics.photoUrl) : null;
  const website = sanitizeLinkUrl(basics.website);
  const icon = (symbol: string) => (theme.display.showIcons ? `<span class="cvb-ico">${symbol}</span>` : '');

  const contacts = [
    basics.email ? `<span>${icon('✉')}${escapeHtml(basics.email)}</span>` : '',
    basics.phone ? `<span>${icon('☎')}${escapeHtml(basics.phone)}</span>` : '',
    basics.location ? `<span>${icon('⌖')}${escapeHtml(basics.location)}</span>` : '',
    website ? `<span>${icon('↗')}<a href="${escapeHtml(website)}">${escapeHtml(website)}</a></span>` : '',
  ]
    .filter(Boolean)
    .join('');

  const photoHtml = photo
    ? `<div class="cvb-photo-wrap"><img class="cvb-photo" src="${escapeHtml(photo)}" alt="${escapeHtml(basics.name || 'Profile photo')}" /></div>`
    : '';

  return `<header class="cvb-header cvb-header-${preset.headerStyle}">
    <div class="cvb-header-main">
      ${photoHtml}
      <div class="cvb-header-text">
        <h1 class="cvb-name">${escapeHtml(basics.name || 'Your Name')}</h1>
        ${basics.title ? `<p class="cvb-role">${escapeHtml(basics.title)}</p>` : ''}
        ${contacts ? `<div class="cvb-contacts">${contacts}</div>` : ''}
      </div>
    </div>
  </header>`;
}

function buildCss(preset: TemplatePreset, theme: ResumeThemeConfig): string {
  const marginMm = Math.max(8, Math.min(30, Math.round(theme.spacing.margins * 0.65)));
  const dividerCss =
    theme.display.dividerStyle === 'none'
      ? 'border-bottom: none;'
      : theme.display.dividerStyle === 'dotted'
        ? `border-bottom: 1px dotted ${theme.colors.secondary};`
        : theme.display.dividerStyle === 'accent'
          ? `border-bottom: 2px solid ${theme.colors.accent};`
          : `border-bottom: 1px solid ${theme.colors.primary};`;

  const sidePct = theme.spacing.columnRatio;
  const mainPct = 100 - sidePct;
  const gridCols =
    preset.sidebarPosition === 'right'
      ? `minmax(0, ${mainPct}fr) minmax(0, ${sidePct}fr)`
      : `minmax(0, ${sidePct}fr) minmax(0, ${mainPct}fr)`;

  return `
@page {
  size: A4;
  margin: ${marginMm}mm;
}
.cvb-sheet, .cvb-sheet * {
  box-sizing: border-box;
}
.cvb-sheet {
  --cvb-primary: ${theme.colors.primary};
  --cvb-secondary: ${theme.colors.secondary};
  --cvb-accent: ${theme.colors.accent};
  width: 100%;
  max-width: 210mm;
  min-height: 297mm;
  margin: 0 auto;
  padding: ${marginMm}mm;
  background: #ffffff;
  color: #0f172a;
  font-family: ${theme.typography.fontFamily}, 'Noto Sans Khmer', 'Khmer OS Siemreap', 'Plus Jakarta Sans', 'Inter', sans-serif;
  font-size: ${theme.typography.fontSize}pt;
  line-height: ${Math.max(theme.typography.lineSpacing, 1.35)};
  overflow-wrap: anywhere;
  word-break: break-word;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
@media print {
  body { margin: 0; background: #ffffff; }
  .cvb-sheet {
    max-width: none;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }
}
.cvb-sheet a {
  color: var(--cvb-accent);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.cvb-muted {
  color: var(--cvb-secondary);
}
.cvb-header {
  margin-bottom: ${theme.spacing.sectionSpacing}px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--cvb-accent);
}
.cvb-header-banner {
  background: var(--cvb-primary);
  color: #ffffff;
  padding: 18px 20px;
  border-radius: 6px;
  border-bottom: none;
}
.cvb-header-banner .cvb-role,
.cvb-header-banner .cvb-contacts,
.cvb-header-banner a {
  color: #e2e8f0;
}
.cvb-header-centered .cvb-header-main {
  flex-direction: column;
  text-align: center;
  align-items: center;
}
.cvb-header-centered .cvb-contacts {
  justify-content: center;
}
.cvb-header-main {
  display: flex;
  align-items: center;
  gap: 16px;
}
.cvb-photo-wrap {
  flex: 0 0 auto;
}
.cvb-photo {
  width: 68px;
  height: 68px;
  border-radius: 9999px;
  object-fit: cover;
  border: 2px solid var(--cvb-accent);
}
.cvb-header-text {
  flex: 1 1 auto;
  min-width: 0;
}
.cvb-name {
  margin: 0;
  font-size: ${Math.round(theme.typography.headingSize * 1.35)}pt;
  line-height: 1.25;
  font-weight: 700;
  color: inherit;
}
.cvb-header:not(.cvb-header-banner) .cvb-name {
  color: var(--cvb-primary);
}
.cvb-role {
  margin: 4px 0 0;
  font-size: ${Math.round(theme.typography.fontSize * 1.15)}pt;
  font-weight: 600;
  color: var(--cvb-accent);
}
.cvb-contacts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 8px;
  font-size: 0.9em;
  color: var(--cvb-secondary);
}
.cvb-ico {
  margin-right: 4px;
  color: var(--cvb-accent);
}
.cvb-columns {
  display: grid;
  grid-template-columns: ${gridCols};
  gap: 20px;
  align-items: start;
}
.cvb-sidebar, .cvb-main {
  min-width: 0;
}
.cvb-sidebar {
  background: #f8fafc;
  padding: 12px;
  border-radius: 6px;
}
.cvb-section {
  margin-bottom: ${theme.spacing.sectionSpacing}px;
}
.cvb-section:last-child {
  margin-bottom: 0;
}
.cvb-section-title {
  margin: 0 0 8px;
  padding-bottom: 4px;
  font-size: ${theme.typography.headingSize * 0.78}pt;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--cvb-primary);
  ${dividerCss}
  break-after: avoid;
  page-break-after: avoid;
}
.cvb-summary {
  margin: 0;
  white-space: pre-line;
}
.cvb-entry {
  margin-bottom: 10px;
  break-inside: avoid;
  page-break-inside: avoid;
}
.cvb-entry:last-child {
  margin-bottom: 0;
}
.cvb-entry-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
}
.cvb-entry-title {
  margin: 0;
  font-size: 1.02em;
  font-weight: 700;
  color: var(--cvb-primary);
}
.cvb-entry-sub {
  font-size: 0.94em;
  font-weight: 500;
  color: var(--cvb-secondary);
}
.cvb-entry-date {
  flex: 0 0 auto;
  font-size: 0.88em;
  color: var(--cvb-secondary);
  white-space: nowrap;
}
.cvb-entry-link {
  font-size: 0.88em;
}
.cvb-entry-desc {
  margin: 4px 0 0;
  white-space: pre-line;
}
.cvb-bullets {
  margin: 4px 0 0;
  padding-left: 16px;
}
.cvb-bullets li {
  margin-bottom: 2px;
}
.cvb-tech-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 5px;
  font-size: 0.85em;
}
.cvb-tech-chip, .cvb-tag {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 4px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: var(--cvb-primary);
  font-size: 0.88em;
}
.cvb-skill-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.cvb-tag-lvl {
  font-style: normal;
  color: var(--cvb-secondary);
}
.cvb-skill-bars, .cvb-skill-dots {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cvb-skill-bar-label, .cvb-skill-dot-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.92em;
  margin-bottom: 2px;
}
.cvb-bar-track {
  height: 5px;
  border-radius: 9999px;
  background: #e2e8f0;
  overflow: hidden;
}
.cvb-bar-fill {
  height: 100%;
  background: var(--cvb-accent);
}
.cvb-dots {
  display: inline-flex;
  gap: 3px;
}
.cvb-dot {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: #cbd5e1;
}
.cvb-dot-on {
  background: var(--cvb-accent);
}
.cvb-skill-list, .cvb-lang-list {
  margin: 0;
  padding-left: 16px;
}
.cvb-lang-list {
  list-style: none;
  padding-left: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cvb-lang-list li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
`.trim();
}

const SIDEBAR_KEYS = new Set(['skills', 'languages', 'certificates', 'awards']);

/**
 * Pure browser-safe renderer converting template-independent ResumeDocument +
 * ResumeThemeConfig + TemplatePreset into print-ready A4 HTML and CSS.
 */
export function renderResumeHtml(input: RenderResumeInput): RenderedResumeOutput {
  const preset = getTemplatePreset(input.templateKey);
  const theme = resolveTemplateTheme(preset, input.themeConfig);
  const { document } = input;

  const visibleSections = [...document.sections]
    .filter((sec) => sec.visible && sec.key !== 'basics')
    .sort((a, b) => a.order - b.order);

  const headerHtml = renderHeader(document, preset, theme);
  let bodyHtml = '';

  if (theme.layout === 'two-column') {
    const sideHtml = visibleSections
      .filter((sec) => SIDEBAR_KEYS.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, theme))
      .filter(Boolean)
      .join('\n');

    const mainHtml = visibleSections
      .filter((sec) => !SIDEBAR_KEYS.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, theme))
      .filter(Boolean)
      .join('\n');

    if (sideHtml) {
      const aside = `<aside class="cvb-sidebar">${sideHtml}</aside>`;
      const main = `<main class="cvb-main">${mainHtml}</main>`;
      bodyHtml = `<div class="cvb-columns">${
        preset.sidebarPosition === 'right' ? `${main}\n${aside}` : `${aside}\n${main}`
      }</div>`;
    } else {
      bodyHtml = `<main class="cvb-main">${mainHtml}</main>`;
    }
  } else {
    bodyHtml = visibleSections
      .map((sec) => renderSectionContent(sec, document, theme))
      .filter(Boolean)
      .join('\n');
  }

  const css = buildCss(preset, theme);
  const html = `<div class="cvb-sheet" data-template="${escapeHtml(preset.slug)}" lang="${escapeHtml(document.locale)}">
  ${headerHtml}
  ${bodyHtml}
</div>`;

  const fontLinks =
    input.includeFontLinks === false
      ? ''
      : `<link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Khmer:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />`;

  const fullHtml = `<!DOCTYPE html>
<html lang="${escapeHtml(document.locale)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(document.basics.name || 'Resume')}</title>
  ${fontLinks}
  <style>${css}</style>
</head>
<body>
  ${html}
</body>
</html>`;

  return { html, css, fullHtml, preset, theme };
}
