'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { Button, Input, Label } from '@cv-builder/ui';
import type { ResumeDocument, ResumeSectionMeta } from '@cv-builder/resume-schema';
import { useI18n } from '@/i18n/context';
import {
  createAwardItem,
  createCertificateItem,
  createCustomItem,
  createEducationItem,
  createLanguageItem,
  createProjectItem,
  createSkillItem,
  createWorkItem,
  makeId,
  moveArrayItem,
} from '@/lib/resume-helpers';
import { RepeatableItemCard } from './repeatable-item-card';

interface SectionEditorProps {
  document: ResumeDocument;
  section: ResumeSectionMeta;
  onChange: (next: ResumeDocument) => void;
}

const TEXTAREA_CLS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600';

/** Renders the form fields for whichever core or optional section is currently selected. */
export function SectionEditor({ document, section, onChange }: SectionEditorProps): React.JSX.Element {
  const { messages } = useI18n();
  const { fields, itemActions } = messages.builder;

  function renderArrayList<T extends { id: string }>(
    items: T[],
    createItem: () => T,
    idPrefix: string,
    getTitle: (item: T, idx: number) => string,
    updateItems: (nextItems: T[]) => void,
    renderFields: (item: T, patchItem: (patch: Partial<T>) => void) => React.ReactNode,
  ): React.JSX.Element {
    return (
      <div className="space-y-3">
        {items.length === 0 && <p className="text-sm text-slate-500">{itemActions.emptyList}</p>}
        {items.map((item, idx) => (
          <RepeatableItemCard
            key={item.id}
            title={getTitle(item, idx)}
            index={idx}
            total={items.length}
            onMove={(dir) => updateItems(moveArrayItem(items, idx, idx + dir))}
            onDuplicate={() => {
              const copy = { ...item, id: makeId(idPrefix) };
              updateItems([...items.slice(0, idx + 1), copy, ...items.slice(idx + 1)]);
            }}
            onDelete={() => updateItems(items.filter((entry) => entry.id !== item.id))}
          >
            {renderFields(item, (patch) =>
              updateItems(items.map((entry) => (entry.id === item.id ? { ...entry, ...patch } : entry))),
            )}
          </RepeatableItemCard>
        ))}
        <Button type="button" variant="outline" onClick={() => updateItems([...items, createItem()])}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{itemActions.addRecord}</span>
        </Button>
      </div>
    );
  }

  function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ ...document, basics: { ...document.basics, photoUrl: reader.result } });
      }
    };
    reader.readAsDataURL(file);
  }

  switch (section.key) {
    case 'basics':
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="b-name">{fields.name}</Label>
            <Input
              id="b-name"
              value={document.basics.name}
              onChange={(e) => onChange({ ...document, basics: { ...document.basics, name: e.target.value } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b-title">{fields.jobTitle}</Label>
            <Input
              id="b-title"
              value={document.basics.title}
              onChange={(e) => onChange({ ...document, basics: { ...document.basics, title: e.target.value } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b-email">{fields.email}</Label>
            <Input
              id="b-email"
              type="email"
              value={document.basics.email}
              onChange={(e) => onChange({ ...document, basics: { ...document.basics, email: e.target.value } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b-phone">{fields.phone}</Label>
            <Input
              id="b-phone"
              value={document.basics.phone}
              onChange={(e) => onChange({ ...document, basics: { ...document.basics, phone: e.target.value } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b-location">{fields.location}</Label>
            <Input
              id="b-location"
              value={document.basics.location}
              onChange={(e) =>
                onChange({ ...document, basics: { ...document.basics, location: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b-website">{fields.website}</Label>
            <Input
              id="b-website"
              value={document.basics.website ?? ''}
              onChange={(e) =>
                onChange({ ...document, basics: { ...document.basics, website: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="b-photo">{fields.photoUrl}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="b-photo"
                value={document.basics.photoUrl ?? ''}
                onChange={(e) =>
                  onChange({ ...document, basics: { ...document.basics, photoUrl: e.target.value } })
                }
                className="min-w-[200px] flex-1"
              />
              <label className="inline-flex cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                <span>{fields.uploadPhoto}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} />
              </label>
              {document.basics.photoUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange({ ...document, basics: { ...document.basics, photoUrl: '' } })}
                >
                  {fields.clearPhoto}
                </Button>
              )}
            </div>
          </div>
        </div>
      );

    case 'summary':
      return (
        <div className="space-y-1.5">
          <Label htmlFor="b-summary">{fields.summary}</Label>
          <textarea
            id="b-summary"
            rows={5}
            value={document.summary}
            onChange={(e) => onChange({ ...document, summary: e.target.value })}
            className={TEXTAREA_CLS}
          />
        </div>
      );

    case 'work':
      return renderArrayList(
        document.work,
        createWorkItem,
        'work',
        (item, idx) => item.position || item.company || `${section.label} #${idx + 1}`,
        (work) => onChange({ ...document, work }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-pos`}>{fields.position}</Label>
              <Input id={`${item.id}-pos`} value={item.position} onChange={(e) => patch({ position: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-comp`}>{fields.company}</Label>
              <Input id={`${item.id}-comp`} value={item.company} onChange={(e) => patch({ company: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-loc`}>{fields.location}</Label>
              <Input id={`${item.id}-loc`} value={item.location ?? ''} onChange={(e) => patch({ location: e.target.value })} />
            </div>
            <div className="flex items-end pb-2">
              <label htmlFor={`${item.id}-cur`} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  id={`${item.id}-cur`}
                  type="checkbox"
                  checked={Boolean(item.current)}
                  onChange={(e) => patch({ current: e.target.checked })}
                />
                <span>{fields.currentRole}</span>
              </label>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-start`}>{fields.startDate}</Label>
              <Input id={`${item.id}-start`} value={item.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-end`}>{fields.endDate}</Label>
              <Input
                id={`${item.id}-end`}
                value={item.endDate ?? ''}
                disabled={Boolean(item.current)}
                onChange={(e) => patch({ endDate: e.target.value })}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-desc`}>{fields.description}</Label>
              <textarea
                id={`${item.id}-desc`}
                rows={3}
                value={item.summary}
                onChange={(e) => patch({ summary: e.target.value })}
                className={TEXTAREA_CLS}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-hl`}>{fields.highlights}</Label>
              <textarea
                id={`${item.id}-hl`}
                rows={3}
                placeholder={fields.highlightsHint}
                value={item.highlights.join('\n')}
                onChange={(e) =>
                  patch({
                    highlights: e.target.value
                      .split('\n')
                      .map((line) => line.trim())
                      .filter(Boolean),
                  })
                }
                className={TEXTAREA_CLS}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-tech`}>{fields.technologies}</Label>
              <Input
                id={`${item.id}-tech`}
                placeholder={fields.technologiesHint}
                value={(item.technologies ?? []).join(', ')}
                onChange={(e) =>
                  patch({
                    technologies: e.target.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
          </div>
        ),
      );

    case 'education':
      return renderArrayList(
        document.education,
        createEducationItem,
        'edu',
        (item, idx) => item.institution || item.degree || `${section.label} #${idx + 1}`,
        (education) => onChange({ ...document, education }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-inst`}>{fields.institution}</Label>
              <Input id={`${item.id}-inst`} value={item.institution} onChange={(e) => patch({ institution: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-deg`}>{fields.degree}</Label>
              <Input id={`${item.id}-deg`} value={item.degree} onChange={(e) => patch({ degree: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-field`}>{fields.fieldOfStudy}</Label>
              <Input id={`${item.id}-field`} value={item.field ?? ''} onChange={(e) => patch({ field: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-gpa`}>{fields.gpa}</Label>
              <Input id={`${item.id}-gpa`} value={item.gpa ?? ''} onChange={(e) => patch({ gpa: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-start`}>{fields.startDate}</Label>
              <Input id={`${item.id}-start`} value={item.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-end`}>{fields.endDate}</Label>
              <Input id={`${item.id}-end`} value={item.endDate ?? ''} onChange={(e) => patch({ endDate: e.target.value })} />
            </div>
          </div>
        ),
      );

    case 'skills':
      return renderArrayList(
        document.skills,
        createSkillItem,
        'skill',
        (item, idx) => item.name || `${section.label} #${idx + 1}`,
        (skills) => onChange({ ...document, skills }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-name`}>{fields.skillName}</Label>
              <Input id={`${item.id}-name`} value={item.name} onChange={(e) => patch({ name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-lvl`}>{fields.skillLevel}</Label>
              <Input id={`${item.id}-lvl`} value={item.level ?? ''} onChange={(e) => patch({ level: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-cat`}>{fields.skillCategory}</Label>
              <Input id={`${item.id}-cat`} value={item.category ?? ''} onChange={(e) => patch({ category: e.target.value })} />
            </div>
          </div>
        ),
      );

    case 'projects':
      return renderArrayList(
        document.projects,
        createProjectItem,
        'proj',
        (item, idx) => item.name || `${section.label} #${idx + 1}`,
        (projects) => onChange({ ...document, projects }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-name`}>{fields.projectName}</Label>
              <Input id={`${item.id}-name`} value={item.name} onChange={(e) => patch({ name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-role`}>{fields.role}</Label>
              <Input id={`${item.id}-role`} value={item.role ?? ''} onChange={(e) => patch({ role: e.target.value })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-url`}>{fields.url}</Label>
              <Input id={`${item.id}-url`} value={item.url ?? ''} onChange={(e) => patch({ url: e.target.value })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-desc`}>{fields.description}</Label>
              <textarea
                id={`${item.id}-desc`}
                rows={3}
                value={item.summary}
                onChange={(e) => patch({ summary: e.target.value })}
                className={TEXTAREA_CLS}
              />
            </div>
          </div>
        ),
      );

    case 'certificates':
      return renderArrayList(
        document.certificates,
        createCertificateItem,
        'cert',
        (item, idx) => item.name || `${section.label} #${idx + 1}`,
        (certificates) => onChange({ ...document, certificates }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-name`}>{fields.certificateName}</Label>
              <Input id={`${item.id}-name`} value={item.name} onChange={(e) => patch({ name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-iss`}>{fields.issuer}</Label>
              <Input id={`${item.id}-iss`} value={item.issuer} onChange={(e) => patch({ issuer: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-date`}>{fields.date}</Label>
              <Input id={`${item.id}-date`} value={item.date ?? ''} onChange={(e) => patch({ date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-url`}>{fields.url}</Label>
              <Input id={`${item.id}-url`} value={item.url ?? ''} onChange={(e) => patch({ url: e.target.value })} />
            </div>
          </div>
        ),
      );

    case 'languages':
      return renderArrayList(
        document.languages,
        createLanguageItem,
        'lang',
        (item, idx) => item.name || `${section.label} #${idx + 1}`,
        (languages) => onChange({ ...document, languages }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-name`}>{fields.languageName}</Label>
              <Input id={`${item.id}-name`} value={item.name} onChange={(e) => patch({ name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-flu`}>{fields.fluency}</Label>
              <Input id={`${item.id}-flu`} value={item.fluency} onChange={(e) => patch({ fluency: e.target.value })} />
            </div>
          </div>
        ),
      );

    case 'awards':
      return renderArrayList(
        document.awards,
        createAwardItem,
        'award',
        (item, idx) => item.title || `${section.label} #${idx + 1}`,
        (awards) => onChange({ ...document, awards }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-title`}>{fields.awardTitle}</Label>
              <Input id={`${item.id}-title`} value={item.title} onChange={(e) => patch({ title: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-iss`}>{fields.issuer}</Label>
              <Input id={`${item.id}-iss`} value={item.issuer ?? ''} onChange={(e) => patch({ issuer: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-date`}>{fields.date}</Label>
              <Input id={`${item.id}-date`} value={item.date ?? ''} onChange={(e) => patch({ date: e.target.value })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-desc`}>{fields.description}</Label>
              <textarea
                id={`${item.id}-desc`}
                rows={2}
                value={item.summary ?? ''}
                onChange={(e) => patch({ summary: e.target.value })}
                className={TEXTAREA_CLS}
              />
            </div>
          </div>
        ),
      );

    case 'custom':
      return renderArrayList(
        section.customItems ?? [],
        createCustomItem,
        'custom',
        (item, idx) => item.title || `${section.label} #${idx + 1}`,
        (customItems) =>
          onChange({
            ...document,
            sections: document.sections.map((s) => (s.id === section.id ? { ...s, customItems } : s)),
          }),
        (item, patch) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-title`}>{fields.customTitle}</Label>
              <Input id={`${item.id}-title`} value={item.title} onChange={(e) => patch({ title: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-sub`}>{fields.customSubtitle}</Label>
              <Input id={`${item.id}-sub`} value={item.subtitle ?? ''} onChange={(e) => patch({ subtitle: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${item.id}-date`}>{fields.date}</Label>
              <Input id={`${item.id}-date`} value={item.date ?? ''} onChange={(e) => patch({ date: e.target.value })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${item.id}-desc`}>{fields.description}</Label>
              <textarea
                id={`${item.id}-desc`}
                rows={2}
                value={item.summary ?? ''}
                onChange={(e) => patch({ summary: e.target.value })}
                className={TEXTAREA_CLS}
              />
            </div>
          </div>
        ),
      );
  }
}
