import {
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
  type PartialResumeThemeConfig,
  type ResumeLocale,
  type ResumeThemeConfig,
  type ThemeDividerStyle,
  type ThemeSkillStyle,
} from '@cv-builder/resume-schema';

export type HeaderStyle = 'left' | 'centered' | 'banner' | 'split';
export type SidebarPosition = 'left' | 'right';
export type LayoutVariant =
  | 'navy-sidebar-timeline'
  | 'banner-overlap-gray'
  | 'navy-sidebar-badges'
  | 'accent-strip-dark-header'
  | 'sidebar-header-pills'
  | 'editorial-framed-ribbon'
  | 'ats-classic'
  | 'executive-serif'
  | 'modern-accent-bar'
  | 'academic-centered';

export type SidebarBgMode = 'primary' | 'accent' | 'fixed-tint';
export type PhotoShape = 'circle' | 'framed-square' | 'rounded';
export type TimelineStyle = 'none' | 'filled-dots' | 'hollow-dots';
export type HeadingDecoration = 'plain' | 'icon-badge' | 'pill' | 'ribbon';
export type NameStyle = 'bold' | 'split-weight' | 'editorial-serif';

export interface TemplatePreset {
  slug: string;
  engineKey: string;
  nameEn: string;
  nameKm: string;
  descriptionEn: string;
  descriptionKm: string;
  categorySlug: string;
  industry: string;
  jobLevel: 'student' | 'entry' | 'mid' | 'senior' | 'executive' | 'all';
  style: string;
  columns: 1 | 2;
  recommendedPages: 1 | 2;
  isAtsFriendly: boolean;
  supportsPhoto: boolean;
  isPremium: boolean;
  supportsKhmer: boolean;
  supportsEnglish: boolean;
  primaryColor: string;
  accentColor: string;
  headerStyle: HeaderStyle;
  sidebarPosition: SidebarPosition;
  dividerStyle: ThemeDividerStyle;
  skillStyle: ThemeSkillStyle;
  layoutVariant: LayoutVariant;
  sidebarBgMode: SidebarBgMode;
  sidebarBgColor: string;
  sidebarTextColor: string;
  photoShape: PhotoShape;
  timelineStyle: TimelineStyle;
  headingDecoration: HeadingDecoration;
  nameStyle: NameStyle;
}

interface VariantDefaults {
  sidebarBgMode: SidebarBgMode;
  sidebarBgColor: string;
  sidebarTextColor: string;
  photoShape: PhotoShape;
  timelineStyle: TimelineStyle;
  headingDecoration: HeadingDecoration;
  nameStyle: NameStyle;
}

const VARIANT_DEFAULTS: Record<LayoutVariant, VariantDefaults> = {
  'navy-sidebar-timeline': {
    sidebarBgMode: 'primary',
    sidebarBgColor: '#163853',
    sidebarTextColor: '#f8fafc',
    photoShape: 'circle',
    timelineStyle: 'filled-dots',
    headingDecoration: 'plain',
    nameStyle: 'split-weight',
  },
  'banner-overlap-gray': {
    sidebarBgMode: 'fixed-tint',
    sidebarBgColor: '#e5e7eb',
    sidebarTextColor: '#1e293b',
    photoShape: 'circle',
    timelineStyle: 'hollow-dots',
    headingDecoration: 'icon-badge',
    nameStyle: 'bold',
  },
  'navy-sidebar-badges': {
    sidebarBgMode: 'primary',
    sidebarBgColor: '#12314a',
    sidebarTextColor: '#ffffff',
    photoShape: 'circle',
    timelineStyle: 'filled-dots',
    headingDecoration: 'icon-badge',
    nameStyle: 'bold',
  },
  'accent-strip-dark-header': {
    sidebarBgMode: 'accent',
    sidebarBgColor: '#facc15',
    sidebarTextColor: '#111827',
    photoShape: 'circle',
    timelineStyle: 'filled-dots',
    headingDecoration: 'plain',
    nameStyle: 'bold',
  },
  'sidebar-header-pills': {
    sidebarBgMode: 'primary',
    sidebarBgColor: '#1b3140',
    sidebarTextColor: '#ffffff',
    photoShape: 'circle',
    timelineStyle: 'none',
    headingDecoration: 'pill',
    nameStyle: 'bold',
  },
  'editorial-framed-ribbon': {
    sidebarBgMode: 'fixed-tint',
    sidebarBgColor: '#edd8d8',
    sidebarTextColor: '#2c1f21',
    photoShape: 'framed-square',
    timelineStyle: 'none',
    headingDecoration: 'ribbon',
    nameStyle: 'editorial-serif',
  },
  'ats-classic': {
    sidebarBgMode: 'fixed-tint',
    sidebarBgColor: '#f8fafc',
    sidebarTextColor: '#0f172a',
    photoShape: 'rounded',
    timelineStyle: 'none',
    headingDecoration: 'plain',
    nameStyle: 'bold',
  },
  'executive-serif': {
    sidebarBgMode: 'fixed-tint',
    sidebarBgColor: '#f8fafc',
    sidebarTextColor: '#0f172a',
    photoShape: 'rounded',
    timelineStyle: 'none',
    headingDecoration: 'plain',
    nameStyle: 'editorial-serif',
  },
  'modern-accent-bar': {
    sidebarBgMode: 'fixed-tint',
    sidebarBgColor: '#f8fafc',
    sidebarTextColor: '#0f172a',
    photoShape: 'circle',
    timelineStyle: 'hollow-dots',
    headingDecoration: 'plain',
    nameStyle: 'split-weight',
  },
  'academic-centered': {
    sidebarBgMode: 'fixed-tint',
    sidebarBgColor: '#f8fafc',
    sidebarTextColor: '#0f172a',
    photoShape: 'rounded',
    timelineStyle: 'none',
    headingDecoration: 'plain',
    nameStyle: 'bold',
  },
};

type OptionalDesignFields =
  | 'engineKey'
  | 'headerStyle'
  | 'sidebarPosition'
  | 'dividerStyle'
  | 'skillStyle'
  | 'layoutVariant'
  | 'sidebarBgMode'
  | 'sidebarBgColor'
  | 'sidebarTextColor'
  | 'photoShape'
  | 'timelineStyle'
  | 'headingDecoration'
  | 'nameStyle';

type PresetInput = Omit<TemplatePreset, OptionalDesignFields> & {
  headerStyle?: HeaderStyle;
  sidebarPosition?: SidebarPosition;
  dividerStyle?: ThemeDividerStyle;
  skillStyle?: ThemeSkillStyle;
  layoutVariant?: LayoutVariant;
  sidebarBgMode?: SidebarBgMode;
  sidebarBgColor?: string;
  sidebarTextColor?: string;
  photoShape?: PhotoShape;
  timelineStyle?: TimelineStyle;
  headingDecoration?: HeadingDecoration;
  nameStyle?: NameStyle;
};

function definePreset(input: PresetInput): TemplatePreset {
  const defaultVariant: LayoutVariant =
    input.columns === 2
      ? 'navy-sidebar-timeline'
      : input.style === 'executive'
        ? 'executive-serif'
        : input.style === 'academic'
          ? 'academic-centered'
          : input.style === 'modern'
            ? 'modern-accent-bar'
            : 'ats-classic';

  const layoutVariant = input.layoutVariant ?? defaultVariant;
  const variantDefaults = VARIANT_DEFAULTS[layoutVariant];

  const defaultHeader: HeaderStyle =
    input.style === 'creative'
      ? 'banner'
      : input.style === 'academic' || input.style === 'executive'
        ? 'centered'
        : input.columns === 2
          ? 'split'
          : 'left';

  return {
    ...input,
    engineKey: input.slug,
    headerStyle: input.headerStyle ?? defaultHeader,
    sidebarPosition: input.sidebarPosition ?? 'left',
    dividerStyle:
      input.dividerStyle ??
      (input.style === 'minimal' ? 'dotted' : input.style === 'modern' || input.style === 'creative' ? 'accent' : 'line'),
    skillStyle:
      input.skillStyle ??
      (input.isAtsFriendly && input.columns === 1 ? 'list' : input.style === 'modern' ? 'tags' : 'bars'),
    layoutVariant,
    sidebarBgMode: input.sidebarBgMode ?? variantDefaults.sidebarBgMode,
    sidebarBgColor:
      input.sidebarBgColor ??
      (variantDefaults.sidebarBgMode === 'primary'
        ? input.primaryColor
        : variantDefaults.sidebarBgMode === 'accent'
          ? input.accentColor
          : variantDefaults.sidebarBgColor),
    sidebarTextColor: input.sidebarTextColor ?? variantDefaults.sidebarTextColor,
    photoShape: input.photoShape ?? variantDefaults.photoShape,
    timelineStyle: input.timelineStyle ?? variantDefaults.timelineStyle,
    headingDecoration: input.headingDecoration ?? variantDefaults.headingDecoration,
    nameStyle: input.nameStyle ?? variantDefaults.nameStyle,
  };
}

/** Curated 6 user-uploaded template styles matching the database catalog. */
export const TEMPLATE_PRESETS: TemplatePreset[] = [
  definePreset({
    slug: 'corporate-navy',
    nameEn: 'Corporate Navy',
    nameKm: 'សាជីវកម្មពណ៌ទឹកប៊ិច',
    descriptionEn: 'Two-column enterprise profile highlighting leadership metrics and skills.',
    descriptionKm: 'គំរូសាជីវកម្មជួរឈរពីរ បង្ហាញសមិទ្ធផល និងជំនាញច្បាស់។',
    categorySlug: 'corporate',
    industry: 'corporate',
    jobLevel: 'senior',
    style: 'corporate',
    columns: 2,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#163853',
    accentColor: '#3b82f6',
    layoutVariant: 'navy-sidebar-timeline',
  }),
  definePreset({
    slug: 'phnom-penh-modern',
    nameEn: 'Phnom Penh Modern',
    nameKm: 'ភ្នំពេញទំនើប',
    descriptionEn: 'Balanced two-column modern layout with subtle accent sidebar and photo support.',
    descriptionKm: 'ប្លង់ទំនើបជួរឈរពីរ និងមានកន្លែងដាក់រូបថត។',
    categorySlug: 'modern',
    industry: 'general',
    jobLevel: 'mid',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#2a3441',
    accentColor: '#0ea5e9',
    headerStyle: 'banner',
    layoutVariant: 'banner-overlap-gray',
    sidebarBgColor: '#e5e7eb',
    sidebarTextColor: '#1e293b',
  }),
  definePreset({
    slug: 'first-career-grid',
    nameEn: 'First Career Grid',
    nameKm: 'ជំហានអាជីពដំបូង',
    descriptionEn: 'Two-column graduate template pairing education timeline with key skills.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់អ្នករកការងារដំបូង។',
    categorySlug: 'fresh-graduate',
    industry: 'general',
    jobLevel: 'entry',
    style: 'professional',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#12314a',
    accentColor: '#2563eb',
    layoutVariant: 'navy-sidebar-badges',
  }),
  definePreset({
    slug: 'chaktomuk-creative',
    nameEn: 'Chaktomuk Creative',
    nameKm: 'ចតុមុខច្នៃប្រឌិត',
    descriptionEn: 'Vibrant two-column creative layout with featured portfolio and photo block.',
    descriptionKm: 'គំរូច្នៃប្រឌិតជួរឈរពីរ បង្ហាញស្នាដៃ និងរូបថតលេចធ្លោ។',
    categorySlug: 'creative',
    industry: 'marketing',
    jobLevel: 'mid',
    style: 'creative',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#111111',
    accentColor: '#facc15',
    skillStyle: 'dots',
    layoutVariant: 'accent-strip-dark-header',
    sidebarBgColor: '#facc15',
    sidebarTextColor: '#111827',
  }),
  definePreset({
    slug: 'intern-spotlight',
    nameEn: 'Intern Spotlight',
    nameKm: 'កម្មសិក្សាការីឆ្នើម',
    descriptionEn: 'Two-column student CV highlighting coursework, projects, and volunteering.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់និស្សិត បង្ហាញគម្រោង និងការងារស្ម័គ្រចិត្ត។',
    categorySlug: 'student',
    industry: 'general',
    jobLevel: 'student',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1b3140',
    accentColor: '#14b8a6',
    layoutVariant: 'sidebar-header-pills',
  }),
  definePreset({
    slug: 'hospitality-welcome',
    nameEn: 'Hospitality Welcome',
    nameKm: 'បដិសណ្ឋារកិច្ច និងទេសចរណ៍',
    descriptionEn: 'Warm two-column resume highlighting languages, service, and guest experience.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់សណ្ឋាគារ ភោជនីយដ្ឋាន និងទេសចរណ៍។',
    categorySlug: 'hospitality',
    industry: 'hospitality',
    jobLevel: 'entry',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#5c3138',
    accentColor: '#9d4e56',
    layoutVariant: 'editorial-framed-ribbon',
    sidebarBgColor: '#edd8d8',
    sidebarTextColor: '#2c1f21',
  }),
];

const PRESET_BY_SLUG = new Map<string, TemplatePreset>(
  TEMPLATE_PRESETS.map((preset) => [preset.slug, preset]),
);

/** Resolves a template preset by slug/engineKey, falling back to corporate-navy. */
export function getTemplatePreset(key?: string | null): TemplatePreset {
  if (key) {
    const found = PRESET_BY_SLUG.get(key);
    if (found) {
      return found;
    }
  }
  return PRESET_BY_SLUG.get('corporate-navy') ?? TEMPLATE_PRESETS[0]!;
}

/** Builds a complete ResumeThemeConfig combining preset defaults with optional user overrides. */
export function resolveTemplateTheme(
  preset: TemplatePreset,
  override?: PartialResumeThemeConfig | ResumeThemeConfig,
): ResumeThemeConfig {
  const presetBase: ResumeThemeConfig = {
    ...DEFAULT_RESUME_THEME_CONFIG,
    layout: preset.columns === 2 ? 'two-column' : 'single-column',
    colors: {
      primary: preset.primaryColor,
      secondary: DEFAULT_RESUME_THEME_CONFIG.colors.secondary,
      accent: preset.accentColor,
    },
    display: {
      showPhoto: preset.supportsPhoto,
      showIcons: true,
      dividerStyle: preset.dividerStyle,
      skillStyle: preset.skillStyle,
    },
  };

  if (!override) {
    return presetBase;
  }
  return mergeResumeThemeConfig(override, presetBase);
}

export function getPresetDefaultLocaleStrings(locale: ResumeLocale): {
  presentLabel: string;
  contactHeading: string;
  technologiesLabel: string;
  gpaLabel: string;
} {
  if (locale === 'km') {
    return {
      presentLabel: 'បច្ចុប្បន្ន',
      contactHeading: 'ទំនាក់ទំនង',
      technologiesLabel: 'បច្ចេកវិទ្យា',
      gpaLabel: 'ពិន្ទុ GPA',
    };
  }
  return {
    presentLabel: 'Present',
    contactHeading: 'Contact',
    technologiesLabel: 'Technologies',
    gpaLabel: 'GPA',
  };
}
