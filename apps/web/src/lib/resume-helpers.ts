import type {
  AwardItem,
  CertificateItem,
  CustomSectionItem,
  EducationItem,
  LanguageItem,
  ProjectItem,
  ResumeDocument,
  ResumeLocale,
  ResumeSectionMeta,
  SkillItem,
  WorkItem,
} from '@cv-builder/resume-schema';

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createWorkItem(): WorkItem {
  return {
    id: makeId('work'),
    company: '',
    position: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    summary: '',
    highlights: [],
    technologies: [],
  };
}

export function createEducationItem(): EducationItem {
  return {
    id: makeId('edu'),
    institution: '',
    degree: '',
    field: '',
    startDate: '',
    endDate: '',
    gpa: '',
    summary: '',
  };
}

export function createSkillItem(): SkillItem {
  return { id: makeId('skill'), name: '', level: 'Intermediate', category: '' };
}

export function createProjectItem(): ProjectItem {
  return {
    id: makeId('proj'),
    name: '',
    role: '',
    url: '',
    startDate: '',
    endDate: '',
    summary: '',
    highlights: [],
  };
}

export function createCertificateItem(): CertificateItem {
  return { id: makeId('cert'), name: '', issuer: '', date: '', url: '' };
}

export function createLanguageItem(): LanguageItem {
  return { id: makeId('lang'), name: '', fluency: 'Professional' };
}

export function createAwardItem(): AwardItem {
  return { id: makeId('award'), title: '', issuer: '', date: '', summary: '' };
}

export function createCustomItem(): CustomSectionItem {
  return { id: makeId('custom'), title: '', subtitle: '', date: '', summary: '' };
}

/** Moves an element inside an array from one index to another cleanly. */
export function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

/** Reorders resume sections and normalizes 0-based order values. */
export function reorderDocumentSections(
  sections: ResumeSectionMeta[],
  sourceId: string,
  targetId: string,
): ResumeSectionMeta[] {
  const sorted = [...sections].sort((a, b) => a.order - b.order);
  const fromIndex = sorted.findIndex((s) => s.id === sourceId);
  const toIndex = sorted.findIndex((s) => s.id === targetId);
  return moveArrayItem(sorted, fromIndex, toIndex).map((section, idx) => ({
    ...section,
    order: idx,
  }));
}

/** Appends a new custom section at the end of the section list. */
export function addCustomSection(doc: ResumeDocument, locale: ResumeLocale): {
  document: ResumeDocument;
  sectionId: string;
} {
  const sectionId = makeId('sec_custom');
  const nextOrder = doc.sections.length;
  const label = locale === 'km' ? 'ផ្នែកផ្ទាល់ខ្លួន' : 'Custom Section';
  const nextSections: ResumeSectionMeta[] = [
    ...doc.sections,
    {
      id: sectionId,
      key: 'custom',
      label,
      visible: true,
      order: nextOrder,
      customItems: [createCustomItem()],
    },
  ];
  return {
    document: { ...doc, sections: nextSections },
    sectionId,
  };
}

/** Duplicates a custom section (giving fresh IDs) right below the source section. */
export function duplicateCustomSection(doc: ResumeDocument, sectionId: string): {
  document: ResumeDocument;
  newSectionId: string | null;
} {
  const sorted = [...doc.sections].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((s) => s.id === sectionId);
  if (idx === -1 || sorted[idx].key !== 'custom') {
    return { document: doc, newSectionId: null };
  }
  const source = sorted[idx];
  const newSectionId = makeId('sec_custom');
  const cloned: ResumeSectionMeta = {
    ...source,
    id: newSectionId,
    label: `${source.label} (Copy)`,
    customItems: (source.customItems ?? []).map((item) => ({ ...item, id: makeId('custom') })),
  };
  const merged = [...sorted.slice(0, idx + 1), cloned, ...sorted.slice(idx + 1)].map((section, i) => ({
    ...section,
    order: i,
  }));
  return {
    document: { ...doc, sections: merged },
    newSectionId,
  };
}
