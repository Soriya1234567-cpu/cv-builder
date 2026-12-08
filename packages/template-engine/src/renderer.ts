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
  type NameStyle,
  type TemplatePreset,
} from './presets.js';

export interface RenderResumeInput {
  document: ResumeDocument;
  templateKey?: string | null;
  themeConfig?: PartialResumeThemeConfig | ResumeThemeConfig;
  /** Includes Google Fonts link for web/PDF rendering (safe fallback to local Khmer/system fonts offline). */
  includeFontLinks?: boolean;
  /** Renders diagonal preview watermark across every page when the CV is not unlocked. */
  watermarked?: boolean;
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

function svgIcon(paths: string): string {
  return `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const SECTION_ICONS: Record<string, string> = {
  contact: svgIcon('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/>'),
  summary: svgIcon('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  work: svgIcon('<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'),
  education: svgIcon('<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>'),
  skills: svgIcon('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'),
  projects: svgIcon('<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),
  certificates: svgIcon('<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>'),
  languages: svgIcon('<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
  awards: svgIcon('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'),
  custom: svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="13" y2="13"/>'),
};

const CONTACT_ICONS = {
  email: svgIcon('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'),
  phone: SECTION_ICONS.contact,
  location: svgIcon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'),
  website: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
};

function renderSectionHeading(
  key: string,
  label: string,
  preset: TemplatePreset,
  theme: ResumeThemeConfig,
): string {
  const showSecIcon =
    theme.display.showIcons &&
    (preset.headingDecoration === 'icon-badge' || preset.headingDecoration === 'pill');
  const iconHtml = showSecIcon
    ? `<span class="cvb-sec-ico">${SECTION_ICONS[key] ?? SECTION_ICONS.custom}</span>`
    : '';
  return `<h2 class="cvb-section-title">${iconHtml}<span class="cvb-sec-label">${escapeHtml(label)}</span></h2>`;
}

function renderFormattedName(name: string, nameStyle: NameStyle): string {
  const clean = name.trim() || 'Your Name';
  if (nameStyle === 'bold') {
    return escapeHtml(clean);
  }
  const parts = clean.split(/\s+/);
  if (parts.length < 2) {
    return escapeHtml(clean);
  }
  const first = parts.slice(0, -1).join(' ');
  const last = parts[parts.length - 1] ?? '';
  return `<span class="cvb-name-first">${escapeHtml(first)}</span> <span class="cvb-name-last">${escapeHtml(last)}</span>`;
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
  preset: TemplatePreset,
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
        ${renderSectionHeading('summary', sec.label, preset, theme)}
        <p class="cvb-summary">${escapeHtml(text)}</p>
      </section>`;
    }
    case 'work': {
      if (doc.work.length === 0) return '';
      const useTimeline = preset.timelineStyle !== 'none';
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
          return `<article class="cvb-entry${useTimeline ? ' cvb-timeline-item' : ''}">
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
        ${renderSectionHeading('work', sec.label, preset, theme)}
        <div class="${useTimeline ? 'cvb-timeline-list' : 'cvb-entries'}">${items}</div>
      </section>`;
    }
    case 'education': {
      if (doc.education.length === 0) return '';
      const useTimeline = preset.timelineStyle !== 'none';
      const items = doc.education
        .map((item) => {
          const range = renderDateRange(item.startDate, item.endDate, false, strings.presentLabel);
          const degreeLine = [item.degree, item.field].filter((v) => v && v.trim()).join(' · ');
          return `<article class="cvb-entry${useTimeline ? ' cvb-timeline-item' : ''}">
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
        ${renderSectionHeading('education', sec.label, preset, theme)}
        <div class="${useTimeline ? 'cvb-timeline-list' : 'cvb-entries'}">${items}</div>
      </section>`;
    }
    case 'skills': {
      const body = renderSkillsBody(doc, theme);
      if (!body) return '';
      return `<section class="cvb-section" data-section="skills">
        ${renderSectionHeading('skills', sec.label, preset, theme)}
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
        ${renderSectionHeading('projects', sec.label, preset, theme)}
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
        ${renderSectionHeading('certificates', sec.label, preset, theme)}
        ${items}
      </section>`;
    }
    case 'languages': {
      if (doc.languages.length === 0) return '';
      return `<section class="cvb-section" data-section="languages">
        ${renderSectionHeading('languages', sec.label, preset, theme)}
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
        ${renderSectionHeading('awards', sec.label, preset, theme)}
        ${items}
      </section>`;
    }
    case 'custom': {
      const items = sec.customItems ?? [];
      if (items.length === 0) return '';
      return `<section class="cvb-section" data-section="custom">
        ${renderSectionHeading('custom', sec.label, preset, theme)}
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

function buildContactItemsHtml(doc: ResumeDocument, theme: ResumeThemeConfig): string[] {
  const { basics } = doc;
  const website = sanitizeLinkUrl(basics.website);
  const icon = (key: keyof typeof CONTACT_ICONS) =>
    theme.display.showIcons ? `<span class="cvb-ico">${CONTACT_ICONS[key]}</span>` : '';

  return [
    basics.email ? `<span class="cvb-contact-item">${icon('email')}<span>${escapeHtml(basics.email)}</span></span>` : '',
    basics.phone ? `<span class="cvb-contact-item">${icon('phone')}<span>${escapeHtml(basics.phone)}</span></span>` : '',
    basics.location ? `<span class="cvb-contact-item">${icon('location')}<span>${escapeHtml(basics.location)}</span></span>` : '',
    website
      ? `<span class="cvb-contact-item">${icon('website')}<a href="${escapeHtml(website)}">${escapeHtml(website)}</a></span>`
      : '',
  ].filter(Boolean);
}

function renderSidebarContactSection(
  doc: ResumeDocument,
  preset: TemplatePreset,
  theme: ResumeThemeConfig,
): string {
  const contactItems = buildContactItemsHtml(doc, theme);
  if (contactItems.length === 0) return '';
  const strings = getPresetDefaultLocaleStrings(doc.locale);
  return `<section class="cvb-section cvb-contact-section">
    ${renderSectionHeading('contact', strings.contactHeading, preset, theme)}
    <div class="cvb-sidebar-contacts">${contactItems.join('')}</div>
  </section>`;
}

function renderPhotoBlock(doc: ResumeDocument, preset: TemplatePreset, theme: ResumeThemeConfig, extraClass = ''): string {
  const photo = theme.display.showPhoto ? sanitizeImageUrl(doc.basics.photoUrl) : null;
  if (!photo) return '';
  return `<div class="cvb-photo-wrap ${extraClass}"><img class="cvb-photo cvb-photo-${preset.photoShape}" src="${escapeHtml(photo)}" alt="${escapeHtml(doc.basics.name || 'Profile photo')}" /></div>`;
}

function renderNameBlock(doc: ResumeDocument, preset: TemplatePreset, includeRule = false): string {
  const { basics } = doc;
  return `<h1 class="cvb-name cvb-name-${preset.nameStyle}">${renderFormattedName(basics.name || 'Your Name', preset.nameStyle)}</h1>
    ${basics.title ? `<p class="cvb-role">${escapeHtml(basics.title)}</p>` : ''}
    ${includeRule ? '<div class="cvb-name-rule"></div>' : ''}`;
}

function renderStandardHeader(
  doc: ResumeDocument,
  preset: TemplatePreset,
  theme: ResumeThemeConfig,
  options: { includePhoto: boolean; includeContacts: boolean; includeRule?: boolean; extraClass?: string },
): string {
  const photoHtml = options.includePhoto ? renderPhotoBlock(doc, preset, theme) : '';
  const contactItems = options.includeContacts ? buildContactItemsHtml(doc, theme) : [];
  const contactsHtml = contactItems.length > 0 ? `<div class="cvb-contacts">${contactItems.join('')}</div>` : '';

  return `<header class="cvb-header cvb-header-${preset.headerStyle}${options.extraClass ? ` ${options.extraClass}` : ''}">
    <div class="cvb-header-main">
      ${photoHtml}
      <div class="cvb-header-text">
        ${renderNameBlock(doc, preset, options.includeRule)}
        ${contactsHtml}
      </div>
    </div>
  </header>`;
}

const FULL_BLEED_TWO_COL_VARIANTS = new Set([
  'navy-sidebar-timeline',
  'navy-sidebar-badges',
  'accent-strip-dark-header',
  'sidebar-header-pills',
  'editorial-framed-ribbon',
]);

function buildCss(preset: TemplatePreset, theme: ResumeThemeConfig, hasPhoto: boolean): string {
  const marginMm = Math.max(8, Math.min(30, Math.round(theme.spacing.margins * 0.65)));
  const isTwoCol = theme.layout === 'two-column';
  const isFullBleed = isTwoCol && FULL_BLEED_TWO_COL_VARIANTS.has(preset.layoutVariant);
  const isBannerOverlap = isTwoCol && preset.layoutVariant === 'banner-overlap-gray';

  const resolvedSidebarBg =
    preset.sidebarBgMode === 'primary'
      ? theme.colors.primary
      : preset.sidebarBgMode === 'accent'
        ? theme.colors.accent
        : preset.sidebarBgColor;

  const isDarkSidebar = isFullBleed && preset.sidebarBgMode === 'primary';
  const isAccentSidebar = isFullBleed && preset.sidebarBgMode === 'accent';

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

  const bannerPadSide =
    isBannerOverlap && hasPhoto
      ? preset.sidebarPosition === 'right'
        ? `padding-right: calc(${sidePct}% + 24px);`
        : `padding-left: calc(${sidePct}% + 24px);`
      : '';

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
  --cvb-sidebar-bg: ${resolvedSidebarBg};
  --cvb-sidebar-text: ${preset.sidebarTextColor};
  width: 100%;
  max-width: 210mm;
  min-height: 297mm;
  position: relative;
  margin: 0 auto;
  padding: ${isFullBleed || isBannerOverlap ? '0' : `${marginMm}mm`};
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
.cvb-watermark-layer {
  position: absolute;
  inset: 0;
  z-index: 50;
  pointer-events: none;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  align-items: center;
  user-select: none;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.cvb-watermark-stamp {
  font-size: 18pt;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(15, 23, 42, 0.15);
  border: 2px solid rgba(15, 23, 42, 0.15);
  padding: 6px 18px;
  border-radius: 6px;
  transform: rotate(-28deg);
  white-space: nowrap;
}
@media print {
  body { margin: 0; background: #ffffff; }
  .cvb-sheet {
    max-width: none;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }
  .cvb-bleed .cvb-columns, .cvb-banner-layout .cvb-columns {
    min-height: 0;
  }
  .cvb-watermark-layer {
    position: fixed;
    inset: 0;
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
  padding: 20px 24px;
  border-radius: ${isBannerOverlap ? '0' : '6px'};
  border-bottom: none;
  ${isBannerOverlap ? 'margin-bottom: 0;' : ''}
  ${bannerPadSide}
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
  width: 72px;
  height: 72px;
  border-radius: 9999px;
  object-fit: cover;
  border: 2px solid var(--cvb-accent);
  display: block;
}
.cvb-photo-framed-square {
  width: 108px;
  height: 118px;
  border-radius: 4px;
  padding: 4px;
  background: #ffffff;
  border: 1.5px solid rgba(15, 23, 42, 0.25);
}
.cvb-photo-rounded {
  border-radius: 10px;
}
.cvb-sidebar .cvb-photo-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}
.cvb-sidebar .cvb-photo-circle {
  width: 102px;
  height: 102px;
  border: 3px solid rgba(255, 255, 255, 0.9);
}
.cvb-sidebar-photo-overlap {
  margin-top: -66px;
  margin-bottom: 14px;
}
.cvb-sidebar-photo-overlap .cvb-photo {
  width: 104px;
  height: 104px;
  border: 4px solid #ffffff;
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.16);
}
.cvb-header-text {
  flex: 1 1 auto;
  min-width: 0;
}
.cvb-name {
  margin: 0;
  font-size: ${Math.round(theme.typography.headingSize * 1.42)}pt;
  line-height: 1.22;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: inherit;
}
.cvb-name-split-weight .cvb-name-first {
  font-weight: 800;
}
.cvb-name-split-weight .cvb-name-last {
  font-weight: 400;
  color: var(--cvb-secondary);
}
.cvb-name-editorial-serif {
  font-family: 'Playfair Display', Georgia, 'Times New Roman', 'Noto Sans Khmer', serif;
  letter-spacing: 0.01em;
}
.cvb-name-editorial-serif .cvb-name-first {
  font-style: italic;
  font-weight: 500;
}
.cvb-name-editorial-serif .cvb-name-last {
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.cvb-header:not(.cvb-header-banner):not(.cvb-header-dark-block) .cvb-name {
  color: var(--cvb-primary);
}
.cvb-role {
  margin: 4px 0 0;
  font-size: ${Math.round(theme.typography.fontSize * 1.1)}pt;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--cvb-accent);
}
.cvb-name-rule {
  width: 44px;
  height: 3px;
  background: var(--cvb-primary);
  margin-top: 8px;
  border-radius: 2px;
}
.cvb-header-banner .cvb-name-rule {
  background: #ffffff;
}
.cvb-contacts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 8px;
  font-size: 0.88em;
  color: var(--cvb-secondary);
}
.cvb-sidebar-contacts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.88em;
}
.cvb-contact-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.cvb-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  color: var(--cvb-accent);
}
.cvb-columns {
  display: grid;
  grid-template-columns: ${gridCols};
  gap: ${isFullBleed || isBannerOverlap ? '0' : '20px'};
  align-items: ${isFullBleed || isBannerOverlap ? 'stretch' : 'start'};
}
.cvb-bleed .cvb-columns {
  min-height: 297mm;
}
.cvb-banner-layout .cvb-columns {
  min-height: calc(297mm - 92px);
}
.cvb-sidebar, .cvb-main {
  min-width: 0;
}
.cvb-sidebar {
  background: ${isFullBleed || isBannerOverlap ? 'var(--cvb-sidebar-bg)' : '#f8fafc'};
  color: ${isFullBleed || isBannerOverlap ? 'var(--cvb-sidebar-text)' : 'inherit'};
  padding: ${isFullBleed ? '22px 18px' : isBannerOverlap ? '20px 18px' : '12px'};
  border-radius: ${isFullBleed || isBannerOverlap ? '0' : '6px'};
}
.cvb-bleed .cvb-main,
.cvb-banner-layout .cvb-main {
  padding: 22px 24px;
}
.cvb-header-dark-block {
  background: var(--cvb-primary);
  color: #ffffff;
  padding: 20px 22px;
  margin: -22px -24px ${theme.spacing.sectionSpacing}px;
  border-radius: 0;
  border-bottom: 4px solid var(--cvb-accent);
}
.cvb-header-dark-block .cvb-role {
  color: var(--cvb-accent);
}
.cvb-header-dark-block .cvb-name-rule {
  background: var(--cvb-accent);
}
.cvb-sidebar-header-block {
  text-align: center;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.22);
}
.cvb-sidebar-header-block .cvb-name {
  font-size: ${Math.round(theme.typography.headingSize * 1.18)}pt;
  color: #ffffff;
}
.cvb-sidebar-header-block .cvb-role {
  font-size: 0.9em;
  color: rgba(255, 255, 255, 0.86);
}
${
  isDarkSidebar
    ? `
.cvb-sidebar .cvb-section-title,
.cvb-sidebar .cvb-entry-title {
  color: #ffffff;
  border-bottom-color: rgba(255, 255, 255, 0.45);
}
.cvb-sidebar .cvb-muted,
.cvb-sidebar .cvb-entry-sub,
.cvb-sidebar .cvb-entry-date,
.cvb-sidebar .cvb-summary,
.cvb-sidebar .cvb-lang-list li span:last-child,
.cvb-sidebar a {
  color: rgba(248, 250, 252, 0.84);
}
.cvb-sidebar .cvb-ico {
  color: rgba(255, 255, 255, 0.9);
}
.cvb-sidebar .cvb-tag,
.cvb-sidebar .cvb-tech-chip {
  background: rgba(255, 255, 255, 0.14);
  border-color: rgba(255, 255, 255, 0.24);
  color: #ffffff;
}
.cvb-sidebar .cvb-tag-lvl {
  color: rgba(255, 255, 255, 0.78);
}
.cvb-sidebar .cvb-bar-track {
  background: rgba(255, 255, 255, 0.2);
}
.cvb-sidebar .cvb-bar-fill {
  background: #ffffff;
}
.cvb-sidebar .cvb-dot {
  background: rgba(255, 255, 255, 0.28);
}
.cvb-sidebar .cvb-dot-on {
  background: #ffffff;
}`
    : ''
}
${
  isAccentSidebar
    ? `
.cvb-sidebar .cvb-section-title {
  color: #111827;
  border-bottom: 2px solid #111827;
}
.cvb-sidebar .cvb-entry-title,
.cvb-sidebar .cvb-ico {
  color: #111827;
}
.cvb-sidebar .cvb-muted,
.cvb-sidebar .cvb-entry-sub,
.cvb-sidebar .cvb-entry-date,
.cvb-sidebar a {
  color: #374151;
}
.cvb-sidebar .cvb-bar-track,
.cvb-sidebar .cvb-dot {
  background: rgba(17, 24, 39, 0.2);
}
.cvb-sidebar .cvb-bar-fill,
.cvb-sidebar .cvb-dot-on {
  background: #111827;
}`
    : ''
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
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: ${theme.typography.headingSize * 0.78}pt;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--cvb-primary);
  ${dividerCss}
  break-after: avoid;
  page-break-after: avoid;
}
.cvb-sec-ico {
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  background: var(--cvb-primary);
  color: #ffffff;
}
${
  isDarkSidebar
    ? `.cvb-sidebar .cvb-sec-ico { background: #ffffff; color: var(--cvb-primary); }`
    : ''
}
${
  preset.headingDecoration === 'pill'
    ? `
.cvb-main .cvb-section-title {
  background: #f1f5f9;
  border-bottom: none;
  border-radius: 9999px;
  padding: 5px 12px 5px 6px;
}
.cvb-sidebar .cvb-section-title {
  background: rgba(0, 0, 0, 0.28);
  border-bottom: none;
  border-radius: 9999px;
  padding: 5px 12px 5px 6px;
  justify-content: center;
}`
    : ''
}
${
  preset.headingDecoration === 'ribbon'
    ? `
.cvb-main .cvb-section-title {
  background: var(--cvb-sidebar-bg);
  color: var(--cvb-primary);
  border-bottom: none;
  border-radius: 6px;
  padding: 5px 12px;
}
.cvb-sidebar .cvb-section-title {
  background: #ffffff;
  color: var(--cvb-primary);
  border-bottom: none;
  border-radius: 6px;
  padding: 5px 12px;
  justify-content: center;
}`
    : ''
}
${
  preset.layoutVariant === 'executive-serif'
    ? `
.cvb-header {
  border-bottom: 3px double var(--cvb-accent);
  padding-bottom: 14px;
}
.cvb-section-title {
  font-family: 'Playfair Display', Georgia, 'Times New Roman', 'Noto Sans Khmer', serif;
  border-bottom: 1px solid var(--cvb-accent);
  letter-spacing: 0.06em;
}
.cvb-summary {
  border-left: 3px solid var(--cvb-accent);
  padding-left: 12px;
}`
    : ''
}
${
  preset.layoutVariant === 'modern-accent-bar'
    ? `
.cvb-header {
  border-bottom: none;
  border-left: 5px solid var(--cvb-accent);
  background: #f8fafc;
  padding: 14px 16px;
  border-radius: 0 6px 6px 0;
}
.cvb-section-title {
  border-bottom: 2px solid #e2e8f0;
  padding-bottom: 5px;
}`
    : ''
}
${
  preset.layoutVariant === 'academic-centered'
    ? `
.cvb-header {
  border-top: 2px solid var(--cvb-primary);
  border-bottom: 1px solid var(--cvb-primary);
  padding: 12px 0;
}
.cvb-header-main {
  flex-direction: column;
  text-align: center;
  align-items: center;
}
.cvb-contacts {
  justify-content: center;
}
.cvb-section-title {
  border-bottom: 1px solid #cbd5e1;
}`
    : ''
}
.cvb-timeline-list {
  position: relative;
  padding-left: 16px;
  border-left: 1.5px solid #cbd5e1;
}
.cvb-timeline-item {
  position: relative;
}
.cvb-timeline-item::before {
  content: '';
  position: absolute;
  left: -21px;
  top: 4px;
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: ${preset.timelineStyle === 'hollow-dots' ? '#ffffff' : 'var(--cvb-primary)'};
  border: 2px solid ${preset.timelineStyle === 'hollow-dots' ? 'var(--cvb-primary)' : 'var(--cvb-primary)'};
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

const DEFAULT_SIDEBAR_KEYS = new Set(['skills', 'languages', 'certificates', 'awards']);
const PILLS_SIDEBAR_KEYS = new Set(['summary', 'languages', 'awards', 'certificates']);
const EDITORIAL_SIDEBAR_KEYS = new Set(['summary', 'skills', 'languages', 'certificates', 'awards']);

/**
 * Pure browser-safe renderer converting template-independent ResumeDocument +
 * ResumeThemeConfig + TemplatePreset into print-ready A4 HTML and CSS.
 */
export function renderResumeHtml(input: RenderResumeInput): RenderedResumeOutput {
  const preset = getTemplatePreset(input.templateKey);
  const theme = resolveTemplateTheme(preset, input.themeConfig);
  const { document } = input;
  const hasPhoto = Boolean(theme.display.showPhoto && sanitizeImageUrl(document.basics.photoUrl));

  const visibleSections = [...document.sections]
    .filter((sec) => sec.visible && sec.key !== 'basics')
    .sort((a, b) => a.order - b.order);

  const isTwoCol = theme.layout === 'two-column';
  const isFullBleed = isTwoCol && FULL_BLEED_TWO_COL_VARIANTS.has(preset.layoutVariant);
  const isBannerOverlap = isTwoCol && preset.layoutVariant === 'banner-overlap-gray';

  let headerHtml = '';
  let bodyHtml = '';

  if (isTwoCol && isBannerOverlap) {
    headerHtml = renderStandardHeader(document, preset, theme, {
      includePhoto: false,
      includeContacts: false,
      includeRule: true,
    });

    const photoHtml = renderPhotoBlock(document, preset, theme, 'cvb-sidebar-photo-overlap');
    const contactSection = renderSidebarContactSection(document, preset, theme);
    const sideSections = visibleSections
      .filter((sec) => DEFAULT_SIDEBAR_KEYS.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, preset, theme))
      .filter(Boolean)
      .join('\n');
    const mainHtml = visibleSections
      .filter((sec) => !DEFAULT_SIDEBAR_KEYS.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, preset, theme))
      .filter(Boolean)
      .join('\n');

    const sideCombined = [photoHtml, contactSection, sideSections].filter(Boolean).join('\n');
    const aside = `<aside class="cvb-sidebar">${sideCombined}</aside>`;
    const main = `<main class="cvb-main">${mainHtml}</main>`;
    bodyHtml = `<div class="cvb-columns">${
      preset.sidebarPosition === 'right' ? `${main}\n${aside}` : `${aside}\n${main}`
    }</div>`;
  } else if (isTwoCol && isFullBleed) {
    const isSidebarHeader = preset.layoutVariant === 'sidebar-header-pills';
    const isEditorial = preset.layoutVariant === 'editorial-framed-ribbon';
    const isDarkRightHeader = preset.layoutVariant === 'accent-strip-dark-header';

    const sidebarKeys = isSidebarHeader
      ? PILLS_SIDEBAR_KEYS
      : isEditorial
        ? EDITORIAL_SIDEBAR_KEYS
        : DEFAULT_SIDEBAR_KEYS;

    const photoHtml = renderPhotoBlock(document, preset, theme);
    const sidebarHeaderHtml = isSidebarHeader
      ? `<div class="cvb-sidebar-header-block">${renderNameBlock(document, preset, false)}</div>`
      : '';
    const contactSection = renderSidebarContactSection(document, preset, theme);
    const sideSections = visibleSections
      .filter((sec) => sidebarKeys.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, preset, theme))
      .filter(Boolean)
      .join('\n');

    const mainHeaderHtml = isSidebarHeader
      ? ''
      : renderStandardHeader(document, preset, theme, {
          includePhoto: false,
          includeContacts: false,
          includeRule: true,
          extraClass: isDarkRightHeader ? 'cvb-header-dark-block' : '',
        });

    const mainSectionsHtml = visibleSections
      .filter((sec) => !sidebarKeys.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, preset, theme))
      .filter(Boolean)
      .join('\n');

    const aside = `<aside class="cvb-sidebar">${[photoHtml, sidebarHeaderHtml, contactSection, sideSections].filter(Boolean).join('\n')}</aside>`;
    const main = `<main class="cvb-main">${[mainHeaderHtml, mainSectionsHtml].filter(Boolean).join('\n')}</main>`;
    bodyHtml = `<div class="cvb-columns">${
      preset.sidebarPosition === 'right' ? `${main}\n${aside}` : `${aside}\n${main}`
    }</div>`;
  } else if (isTwoCol) {
    headerHtml = renderStandardHeader(document, preset, theme, {
      includePhoto: true,
      includeContacts: true,
    });
    const sideHtml = visibleSections
      .filter((sec) => DEFAULT_SIDEBAR_KEYS.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, preset, theme))
      .filter(Boolean)
      .join('\n');
    const mainHtml = visibleSections
      .filter((sec) => !DEFAULT_SIDEBAR_KEYS.has(sec.key))
      .map((sec) => renderSectionContent(sec, document, preset, theme))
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
    headerHtml = renderStandardHeader(document, preset, theme, {
      includePhoto: true,
      includeContacts: true,
    });
    bodyHtml = visibleSections
      .map((sec) => renderSectionContent(sec, document, preset, theme))
      .filter(Boolean)
      .join('\n');
  }

  const watermarked = Boolean(input.watermarked);
  const sheetClasses = [
    'cvb-sheet',
    `cvb-variant-${preset.layoutVariant}`,
    isFullBleed ? 'cvb-bleed' : '',
    isBannerOverlap ? 'cvb-banner-layout' : '',
    watermarked ? 'cvb-watermarked' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const watermarkHtml = watermarked
    ? `<div class="cvb-watermark-layer" data-watermark="true" aria-hidden="true">
    <span class="cvb-watermark-stamp">CV BUILDER KH · PREVIEW</span>
    <span class="cvb-watermark-stamp">CV BUILDER KH · UNPAID</span>
    <span class="cvb-watermark-stamp">CV BUILDER KH · PREVIEW</span>
  </div>`
    : '';

  const css = buildCss(preset, theme, hasPhoto);
  const html = `<div class="${sheetClasses}" data-template="${escapeHtml(preset.slug)}" data-variant="${escapeHtml(preset.layoutVariant)}"${watermarked ? ' data-watermarked="true"' : ''} lang="${escapeHtml(document.locale)}">
  ${headerHtml}
  ${bodyHtml}
  ${watermarkHtml}
</div>`;

  const fontLinks =
    input.includeFontLinks === false
      ? ''
      : `<link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Khmer:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />`;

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
