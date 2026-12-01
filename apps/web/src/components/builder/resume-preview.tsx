'use client';

import * as React from 'react';
import { Award, Briefcase, FileText, FolderGit2, GraduationCap, Languages, Sparkles } from 'lucide-react';
import type { ResumeDocument, ResumeSectionKey, ResumeSectionMeta, ResumeThemeConfig } from '@cv-builder/resume-schema';
import { useI18n } from '@/i18n/context';

interface ResumePreviewProps {
  document: ResumeDocument;
  theme: ResumeThemeConfig;
}

const SIDEBAR_KEYS = new Set<ResumeSectionKey>(['skills', 'languages', 'certificates']);

function SectionIcon({ sectionKey, color }: { sectionKey: ResumeSectionKey; color: string }): React.JSX.Element {
  const props = { className: 'h-3.5 w-3.5 shrink-0', style: { color }, 'aria-hidden': true as const };
  switch (sectionKey) {
    case 'work':
      return <Briefcase {...props} />;
    case 'education':
      return <GraduationCap {...props} />;
    case 'skills':
      return <Sparkles {...props} />;
    case 'projects':
      return <FolderGit2 {...props} />;
    case 'languages':
      return <Languages {...props} />;
    case 'awards':
    case 'certificates':
      return <Award {...props} />;
    default:
      return <FileText {...props} />;
  }
}

/** Real-time A4-proportioned resume preview decoupled cleanly from ResumeDocument JSON. */
export function ResumePreview({ document, theme }: ResumePreviewProps): React.JSX.Element {
  const { messages } = useI18n();
  const visibleSections = React.useMemo(
    () =>
      [...document.sections]
        .filter((s) => s.visible && s.key !== 'basics')
        .sort((a, b) => a.order - b.order),
    [document.sections],
  );

  const basicsVisible = document.sections.find((s) => s.key === 'basics')?.visible ?? true;

  function headingBorder(): React.CSSProperties {
    switch (theme.display.dividerStyle) {
      case 'none':
        return {};
      case 'accent':
        return { borderBottom: `2px solid ${theme.colors.accent}`, paddingBottom: '4px' };
      case 'dotted':
        return { borderBottom: `1px dotted ${theme.colors.secondary}`, paddingBottom: '4px' };
      case 'line':
      default:
        return { borderBottom: '1px solid #cbd5e1', paddingBottom: '4px' };
    }
  }

  function renderSectionBody(section: ResumeSectionMeta): React.ReactNode {
    switch (section.key) {
      case 'summary':
        return document.summary.trim() ? (
          <p className="whitespace-pre-line">{document.summary}</p>
        ) : null;

      case 'work':
        return document.work.length > 0 ? (
          <div className="space-y-3">
            {document.work.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold" style={{ color: theme.colors.primary }}>
                    {item.position || item.company}
                    {item.position && item.company ? ` · ${item.company}` : ''}
                  </p>
                  <span className="text-[0.85em]" style={{ color: theme.colors.secondary }}>
                    {[item.startDate, item.current ? 'Present' : item.endDate].filter(Boolean).join(' – ')}
                  </span>
                </div>
                {item.location && (
                  <p className="text-[0.85em]" style={{ color: theme.colors.secondary }}>
                    {item.location}
                  </p>
                )}
                {item.summary && <p className="whitespace-pre-line">{item.summary}</p>}
                {item.highlights.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4">
                    {item.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
                {item.technologies && item.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {item.technologies.map((tech, i) => (
                      <span
                        key={i}
                        className="rounded px-1.5 py-0.5 text-[0.78em] font-medium"
                        style={{
                          backgroundColor: `${theme.colors.accent}18`,
                          color: theme.colors.accent,
                        }}
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : null;

      case 'education':
        return document.education.length > 0 ? (
          <div className="space-y-2.5">
            {document.education.map((item) => (
              <div key={item.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold" style={{ color: theme.colors.primary }}>
                    {item.degree}
                    {item.field ? ` — ${item.field}` : ''}
                  </p>
                  <span className="text-[0.85em]" style={{ color: theme.colors.secondary }}>
                    {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                  </span>
                </div>
                <p className="text-[0.9em]" style={{ color: theme.colors.secondary }}>
                  {item.institution}
                  {item.gpa ? ` · GPA ${item.gpa}` : ''}
                </p>
              </div>
            ))}
          </div>
        ) : null;

      case 'skills':
        if (document.skills.length === 0) return null;
        if (theme.display.skillStyle === 'list') {
          return <p>{document.skills.map((s) => s.name).filter(Boolean).join(', ')}</p>;
        }
        if (theme.display.skillStyle === 'bars' || theme.display.skillStyle === 'dots') {
          return (
            <div className="space-y-1.5">
              {document.skills.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2">
                  <span>{s.name}</span>
                  {theme.display.skillStyle === 'bars' ? (
                    <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                      <span className="block h-full w-4/5" style={{ backgroundColor: theme.colors.accent }} />
                    </span>
                  ) : (
                    <span className="text-[0.85em]" style={{ color: theme.colors.accent }}>
                      ●●●●○
                    </span>
                  )}
                </div>
              ))}
            </div>
          );
        }
        return (
          <div className="flex flex-wrap gap-1.5">
            {document.skills.map((s) => (
              <span
                key={s.id}
                className="rounded-full border px-2 py-0.5 text-[0.85em]"
                style={{ borderColor: theme.colors.accent, color: theme.colors.primary }}
              >
                {s.name}
                {s.level ? ` (${s.level})` : ''}
              </span>
            ))}
          </div>
        );

      case 'projects':
        return document.projects.length > 0 ? (
          <div className="space-y-2.5">
            {document.projects.map((p) => (
              <div key={p.id}>
                <p className="font-semibold" style={{ color: theme.colors.primary }}>
                  {p.name}
                  {p.role ? ` · ${p.role}` : ''}
                </p>
                {p.url && (
                  <p className="text-[0.85em]" style={{ color: theme.colors.accent }}>
                    {p.url}
                  </p>
                )}
                {p.summary && <p>{p.summary}</p>}
              </div>
            ))}
          </div>
        ) : null;

      case 'certificates':
        return document.certificates.length > 0 ? (
          <ul className="space-y-1">
            {document.certificates.map((c) => (
              <li key={c.id}>
                <span className="font-medium">{c.name}</span>
                {c.issuer ? ` — ${c.issuer}` : ''}
                {c.date ? ` (${c.date})` : ''}
              </li>
            ))}
          </ul>
        ) : null;

      case 'languages':
        return document.languages.length > 0 ? (
          <ul className="space-y-1">
            {document.languages.map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span className="font-medium">{l.name}</span>
                <span style={{ color: theme.colors.secondary }}>{l.fluency}</span>
              </li>
            ))}
          </ul>
        ) : null;

      case 'awards':
        return document.awards.length > 0 ? (
          <ul className="space-y-1.5">
            {document.awards.map((a) => (
              <li key={a.id}>
                <span className="font-medium">{a.title}</span>
                {a.issuer ? ` — ${a.issuer}` : ''}
                {a.date ? ` (${a.date})` : ''}
                {a.summary && <p className="text-[0.9em]">{a.summary}</p>}
              </li>
            ))}
          </ul>
        ) : null;

      case 'custom':
        return section.customItems && section.customItems.length > 0 ? (
          <div className="space-y-2">
            {section.customItems.map((item) => (
              <div key={item.id}>
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{item.title}</span>
                  {item.date && <span style={{ color: theme.colors.secondary }}>{item.date}</span>}
                </div>
                {item.subtitle && <p style={{ color: theme.colors.secondary }}>{item.subtitle}</p>}
                {item.summary && <p>{item.summary}</p>}
              </div>
            ))}
          </div>
        ) : null;

      default:
        return null;
    }
  }

  function renderSectionBlock(section: ResumeSectionMeta): React.JSX.Element | null {
    const body = renderSectionBody(section);
    if (!body) return null;
    return (
      <section key={section.id} style={{ marginTop: `${theme.spacing.sectionSpacing}px` }}>
        <h3
          className="mb-2 flex items-center gap-1.5 font-semibold uppercase tracking-wide"
          style={{
            color: theme.colors.primary,
            fontSize: `${Math.max(10, theme.typography.headingSize * 0.72)}pt`,
            ...headingBorder(),
          }}
        >
          {theme.display.showIcons && <SectionIcon sectionKey={section.key} color={theme.colors.accent} />}
          <span>{section.label}</span>
        </h3>
        {body}
      </section>
    );
  }

  const sidebarSections = visibleSections.filter((s) => SIDEBAR_KEYS.has(s.key));
  const mainSections = visibleSections.filter((s) => !SIDEBAR_KEYS.has(s.key));
  const hasAnyContent =
    Boolean(document.basics.name || document.basics.title || document.summary) ||
    visibleSections.some((s) => renderSectionBody(s) !== null);

  return (
    <div
      className="aspect-[210/297] w-full overflow-auto rounded-lg border border-slate-300 bg-white shadow-sm"
      style={{
        padding: `${theme.spacing.margins}px`,
        fontFamily: theme.typography.fontFamily,
        fontSize: `${theme.typography.fontSize}pt`,
        lineHeight: theme.typography.lineSpacing,
        color: theme.colors.primary,
      }}
    >
      {basicsVisible && (
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="min-w-0 flex-1">
            <h2
              className="font-bold leading-tight"
              style={{ fontSize: `${theme.typography.headingSize}pt`, color: theme.colors.primary }}
            >
              {document.basics.name.trim() || messages.builder.fields.name}
            </h2>
            <p className="mt-0.5 font-medium" style={{ color: theme.colors.accent }}>
              {document.basics.title.trim() || messages.builder.fields.jobTitle}
            </p>
            <p className="mt-2 text-[0.85em]" style={{ color: theme.colors.secondary }}>
              {[
                document.basics.email,
                document.basics.phone,
                document.basics.location,
                document.basics.website,
              ]
                .filter(Boolean)
                .join(' · ') || 'Phnom Penh, Cambodia'}
            </p>
          </div>
          {theme.display.showPhoto && document.basics.photoUrl && (
            <img
              src={document.basics.photoUrl}
              alt={document.basics.name || 'Profile photo'}
              className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
          )}
        </header>
      )}

      {!hasAnyContent && (
        <p className="mt-6 text-sm text-slate-400">{messages.builder.emptyPreviewHint}</p>
      )}

      {theme.layout === 'two-column' ? (
        <div
          className="grid gap-5"
          style={{ gridTemplateColumns: `${theme.spacing.columnRatio}% minmax(0, 1fr)` }}
        >
          <aside className="border-r border-slate-200 pr-4">
            {sidebarSections.map((s) => renderSectionBlock(s))}
          </aside>
          <div>{mainSections.map((s) => renderSectionBlock(s))}</div>
        </div>
      ) : (
        <div>{visibleSections.map((s) => renderSectionBlock(s))}</div>
      )}
    </div>
  );
}
