export type ResumeLocale = 'en' | 'km';

export type ResumeSectionKey =
  | 'basics'
  | 'summary'
  | 'work'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certificates'
  | 'languages'
  | 'awards'
  | 'custom';

export interface ResumeBasics {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website?: string;
  photoUrl?: string;
}

export interface WorkItem {
  id: string;
  company: string;
  position: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  summary: string;
  highlights: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field?: string;
  startDate: string;
  endDate?: string;
  gpa?: string;
  summary?: string;
}

export interface SkillItem {
  id: string;
  name: string;
  level?: string;
  category?: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  role?: string;
  url?: string;
  startDate?: string;
  endDate?: string;
  summary: string;
  highlights: string[];
}

export interface CertificateItem {
  id: string;
  name: string;
  issuer: string;
  date?: string;
  url?: string;
}

export interface LanguageItem {
  id: string;
  name: string;
  fluency: string;
}

export interface AwardItem {
  id: string;
  title: string;
  issuer?: string;
  date?: string;
  summary?: string;
}

export interface CustomSectionItem {
  id: string;
  title: string;
  subtitle?: string;
  date?: string;
  summary?: string;
}

export interface ResumeSectionMeta {
  id: string;
  key: ResumeSectionKey;
  label: string;
  visible: boolean;
  order: number;
  customItems?: CustomSectionItem[];
}

/**
 * Template-independent structured resume JSON (BRD Section 24).
 * Visual styling and template selection live separately in Resume.themeConfig.
 */
export interface ResumeDocument {
  schemaVersion: '1.0';
  locale: ResumeLocale;
  basics: ResumeBasics;
  summary: string;
  work: WorkItem[];
  education: EducationItem[];
  skills: SkillItem[];
  projects: ProjectItem[];
  certificates: CertificateItem[];
  languages: LanguageItem[];
  awards: AwardItem[];
  sections: ResumeSectionMeta[];
}

const DEFAULT_SECTION_LABELS: Record<ResumeLocale, Record<Exclude<ResumeSectionKey, 'custom'>, string>> = {
  en: {
    basics: 'Personal Details',
    summary: 'Professional Summary',
    work: 'Work Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    certificates: 'Certifications',
    languages: 'Languages',
    awards: 'Awards',
  },
  km: {
    basics: 'ព័ត៌មានផ្ទាល់ខ្លួន',
    summary: 'សេចក្តីសង្ខេបវិជ្ជាជីវៈ',
    work: 'បទពិសោធន៍ការងារ',
    education: 'ការអប់រំ',
    skills: 'ជំនាញ',
    projects: 'គម្រោង',
    certificates: 'វិញ្ញាបនបត្រ',
    languages: 'ភាសា',
    awards: 'ពានរង្វាន់',
  },
};

const CORE_SECTION_ORDER: Array<Exclude<ResumeSectionKey, 'custom'>> = [
  'basics',
  'summary',
  'work',
  'education',
  'skills',
  'projects',
  'certificates',
  'languages',
  'awards',
];

/** Builds a valid empty template-independent resume document. */
export function createEmptyResumeDocument(locale: ResumeLocale = 'en'): ResumeDocument {
  const labels = DEFAULT_SECTION_LABELS[locale];
  return {
    schemaVersion: '1.0',
    locale,
    basics: {
      name: '',
      title: '',
      email: '',
      phone: '',
      location: '',
    },
    summary: '',
    work: [],
    education: [],
    skills: [],
    projects: [],
    certificates: [],
    languages: [],
    awards: [],
    sections: CORE_SECTION_ORDER.map((key, index) => ({
      id: `sec_${key}`,
      key,
      label: labels[key],
      visible: true,
      order: index,
    })),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

const FORBIDDEN_TEMPLATE_KEYS = ['templateId', 'templateVersionId', 'themeConfig', 'css', 'html'];

export type ResumeValidationResult =
  | { valid: true; data: ResumeDocument }
  | { valid: false; errors: string[] };

/** Validates a resume JSON payload against the template-independent v1.0 schema. */
export function validateResumeDocument(input: unknown): ResumeValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(input)) {
    return { valid: false, errors: ['Resume document must be a JSON object'] };
  }

  for (const key of FORBIDDEN_TEMPLATE_KEYS) {
    if (key in input) {
      errors.push(`Template-specific key "${key}" is not allowed inside resume content`);
    }
  }

  if (input.schemaVersion !== '1.0') {
    errors.push('schemaVersion must be "1.0"');
  }
  if (input.locale !== 'en' && input.locale !== 'km') {
    errors.push('locale must be "en" or "km"');
  }
  if (!isString(input.summary)) {
    errors.push('summary must be a string');
  }

  if (!isPlainObject(input.basics)) {
    errors.push('basics must be an object');
  } else {
    for (const field of ['name', 'title', 'email', 'phone', 'location'] as const) {
      if (!isString(input.basics[field])) {
        errors.push(`basics.${field} must be a string`);
      }
    }
  }

  for (const arrayField of [
    'work',
    'education',
    'skills',
    'projects',
    'certificates',
    'languages',
    'awards',
    'sections',
  ] as const) {
    if (!Array.isArray(input[arrayField])) {
      errors.push(`${arrayField} must be an array`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data: input as unknown as ResumeDocument };
}
