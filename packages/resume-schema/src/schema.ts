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
  technologies?: string[];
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

export type ThemeLayoutMode = 'single-column' | 'two-column';
export type ThemeDividerStyle = 'none' | 'line' | 'accent' | 'dotted';
export type ThemeSkillStyle = 'tags' | 'bars' | 'dots' | 'list';

export interface ResumeThemeColors {
  primary: string;
  secondary: string;
  accent: string;
}

export interface ResumeThemeTypography {
  fontFamily: string;
  fontSize: number;
  headingSize: number;
  lineSpacing: number;
}

export interface ResumeThemeSpacing {
  sectionSpacing: number;
  margins: number;
  columnRatio: number;
}

export interface ResumeThemeDisplay {
  showPhoto: boolean;
  showIcons: boolean;
  dividerStyle: ThemeDividerStyle;
  skillStyle: ThemeSkillStyle;
}

/**
 * Visual styling configuration stored in Resume.themeConfig separately from
 * template-independent ResumeDocument content.
 */
export interface ResumeThemeConfig {
  layout: ThemeLayoutMode;
  colors: ResumeThemeColors;
  typography: ResumeThemeTypography;
  spacing: ResumeThemeSpacing;
  display: ResumeThemeDisplay;
}

export const DEFAULT_RESUME_THEME_CONFIG: ResumeThemeConfig = {
  layout: 'single-column',
  colors: {
    primary: '#0f172a',
    secondary: '#475569',
    accent: '#059669',
  },
  typography: {
    fontFamily: 'Plus Jakarta Sans, Noto Sans Khmer, sans-serif',
    fontSize: 11,
    headingSize: 16,
    lineSpacing: 1.45,
  },
  spacing: {
    sectionSpacing: 16,
    margins: 20,
    columnRatio: 35,
  },
  display: {
    showPhoto: true,
    showIcons: true,
    dividerStyle: 'line',
    skillStyle: 'tags',
  },
};

export interface PartialResumeThemeConfig {
  layout?: ThemeLayoutMode;
  colors?: Partial<ResumeThemeColors>;
  typography?: Partial<ResumeThemeTypography>;
  spacing?: Partial<ResumeThemeSpacing>;
  display?: Partial<ResumeThemeDisplay>;
}

/** Merges partial theme updates onto defaults or an existing theme config. */
export function mergeResumeThemeConfig(
  patch: PartialResumeThemeConfig,
  base: ResumeThemeConfig = DEFAULT_RESUME_THEME_CONFIG,
): ResumeThemeConfig {
  return {
    layout: patch.layout ?? base.layout,
    colors: { ...base.colors, ...(patch.colors ?? {}) },
    typography: { ...base.typography, ...(patch.typography ?? {}) },
    spacing: { ...base.spacing, ...(patch.spacing ?? {}) },
    display: { ...base.display, ...(patch.display ?? {}) },
  };
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const LAYOUT_MODES: ThemeLayoutMode[] = ['single-column', 'two-column'];
const DIVIDER_STYLES: ThemeDividerStyle[] = ['none', 'line', 'accent', 'dotted'];
const SKILL_STYLES: ThemeSkillStyle[] = ['tags', 'bars', 'dots', 'list'];

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export type ThemeValidationResult =
  | { valid: true; data: ResumeThemeConfig }
  | { valid: false; errors: string[] };

/** Validates a complete ResumeThemeConfig object. */
export function validateResumeThemeConfig(input: unknown): ThemeValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(input)) {
    return { valid: false, errors: ['themeConfig must be an object'] };
  }

  if (!LAYOUT_MODES.includes(input.layout as ThemeLayoutMode)) {
    errors.push('layout must be "single-column" or "two-column"');
  }

  if (!isPlainObject(input.colors)) {
    errors.push('colors must be an object');
  } else {
    for (const key of ['primary', 'secondary', 'accent'] as const) {
      const val = input.colors[key];
      if (!isString(val) || !HEX_COLOR_RE.test(val)) {
        errors.push(`colors.${key} must be a 6-digit hex color`);
      }
    }
  }

  if (!isPlainObject(input.typography)) {
    errors.push('typography must be an object');
  } else {
    if (!isString(input.typography.fontFamily) || input.typography.fontFamily.trim().length === 0) {
      errors.push('typography.fontFamily must be a non-empty string');
    }
    if (!isFiniteInRange(input.typography.fontSize, 8, 18)) {
      errors.push('typography.fontSize must be between 8 and 18');
    }
    if (!isFiniteInRange(input.typography.headingSize, 12, 32)) {
      errors.push('typography.headingSize must be between 12 and 32');
    }
    if (!isFiniteInRange(input.typography.lineSpacing, 1.0, 2.5)) {
      errors.push('typography.lineSpacing must be between 1.0 and 2.5');
    }
  }

  if (!isPlainObject(input.spacing)) {
    errors.push('spacing must be an object');
  } else {
    if (!isFiniteInRange(input.spacing.sectionSpacing, 4, 40)) {
      errors.push('spacing.sectionSpacing must be between 4 and 40');
    }
    if (!isFiniteInRange(input.spacing.margins, 8, 40)) {
      errors.push('spacing.margins must be between 8 and 40');
    }
    if (!isFiniteInRange(input.spacing.columnRatio, 20, 60)) {
      errors.push('spacing.columnRatio must be between 20 and 60');
    }
  }

  if (!isPlainObject(input.display)) {
    errors.push('display must be an object');
  } else {
    if (typeof input.display.showPhoto !== 'boolean') {
      errors.push('display.showPhoto must be a boolean');
    }
    if (typeof input.display.showIcons !== 'boolean') {
      errors.push('display.showIcons must be a boolean');
    }
    if (!DIVIDER_STYLES.includes(input.display.dividerStyle as ThemeDividerStyle)) {
      errors.push('display.dividerStyle must be one of none, line, accent, dotted');
    }
    if (!SKILL_STYLES.includes(input.display.skillStyle as ThemeSkillStyle)) {
      errors.push('display.skillStyle must be one of tags, bars, dots, list');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, data: input as unknown as ResumeThemeConfig };
}
