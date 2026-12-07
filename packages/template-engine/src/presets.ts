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

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  definePreset({
    slug: 'classic-clean',
    nameEn: 'Classic Clean',
    nameKm: 'បុរាណស្អាត',
    descriptionEn: 'Clean single-column A4 template supporting English and Khmer.',
    descriptionKm: 'គំរូ A4 ជួរឈរតែមួយស្អាត គាំទ្រភាសាខ្មែរ និងអង់គ្លេស។',
    categorySlug: 'professional',
    industry: 'general',
    jobLevel: 'all',
    style: 'professional',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e293b',
    accentColor: '#2563eb',
  }),
  definePreset({
    slug: 'ats-standard',
    nameEn: 'ATS Standard',
    nameKm: 'ស្តង់ដារ ATS',
    descriptionEn: 'Strict single-column layout tuned for automated applicant tracking.',
    descriptionKm: 'ប្លង់ជួរឈរតែមួយដែលត្រូវតាមប្រព័ន្ធស្កេន ATS។',
    categorySlug: 'ats-friendly',
    industry: 'general',
    jobLevel: 'all',
    style: 'ats-friendly',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#0f172a',
    accentColor: '#334155',
    skillStyle: 'list',
  }),
  definePreset({
    slug: 'ats-two-page-pro',
    nameEn: 'ATS Two-Page Pro',
    nameKm: 'ATS ពីរទំព័រវិជ្ជាជីវៈ',
    descriptionEn: 'Extended ATS-safe layout for experienced professionals with deep work history.',
    descriptionKm: 'ប្លង់ពីរទំព័រសុវត្ថិភាពសម្រាប់អ្នកមានបទពិសោធន៍ច្រើន។',
    categorySlug: 'ats-friendly',
    industry: 'general',
    jobLevel: 'senior',
    style: 'ats-friendly',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#111827',
    accentColor: '#1d4ed8',
    skillStyle: 'list',
    layoutVariant: 'modern-accent-bar',
    timelineStyle: 'none',
    nameStyle: 'bold',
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
    slug: 'metro-split',
    nameEn: 'Metro Split',
    nameKm: 'ម៉េត្រូបំបែកជួរ',
    descriptionEn: 'Contemporary asymmetric two-column CV with bold skill badges.',
    descriptionKm: 'ប្លង់ជួរឈរពីរទាន់សម័យជាមួយស្លាកជំនាញច្បាស់។',
    categorySlug: 'modern',
    industry: 'general',
    jobLevel: 'mid',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e1b4b',
    accentColor: '#6366f1',
    sidebarPosition: 'right',
    skillStyle: 'tags',
    layoutVariant: 'navy-sidebar-timeline',
  }),
  definePreset({
    slug: 'angkor-professional',
    nameEn: 'Angkor Professional',
    nameKm: 'អង្គរវិជ្ជាជីវៈ',
    descriptionEn: 'Structured professional CV tailored for Cambodia and international employers.',
    descriptionKm: 'គំរូប្រវត្តិរូបវិជ្ជាជីវៈសម្រាប់ក្រុមហ៊ុនក្នុងស្រុក និងអន្តរជាតិ។',
    categorySlug: 'professional',
    industry: 'general',
    jobLevel: 'mid',
    style: 'professional',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e3a8a',
    accentColor: '#2563eb',
    headerStyle: 'split',
    layoutVariant: 'modern-accent-bar',
  }),
  definePreset({
    slug: 'cambodia-corporate',
    nameEn: 'Cambodia Corporate',
    nameKm: 'សាជីវកម្មកម្ពុជា',
    descriptionEn: 'Formal corporate template with clean section dividers and optional photo header.',
    descriptionKm: 'គំរូសាជីវកម្មផ្លូវការជាមួយបន្ទាត់បែងចែកផ្នែកស្អាត។',
    categorySlug: 'corporate',
    industry: 'corporate',
    jobLevel: 'mid',
    style: 'corporate',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#0f172a',
    accentColor: '#0284c7',
  }),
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
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#163853',
    accentColor: '#3b82f6',
    layoutVariant: 'navy-sidebar-timeline',
  }),
  definePreset({
    slug: 'bayon-minimal',
    nameEn: 'Bayon Minimal',
    nameKm: 'បាយ័នសាមញ្ញ',
    descriptionEn: 'Airy minimalist typography with generous whitespace and crisp hierarchy.',
    descriptionKm: 'គំរូសាមញ្ញស្អាតជាមួយគម្លាតទូលាយ និងអក្សរច្បាស់។',
    categorySlug: 'minimal',
    industry: 'general',
    jobLevel: 'all',
    style: 'minimal',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#18181b',
    accentColor: '#52525b',
    headerStyle: 'centered',
    layoutVariant: 'academic-centered',
  }),
  definePreset({
    slug: 'nordic-line',
    nameEn: 'Nordic Line',
    nameKm: 'ណ័រឌីកបន្ទាត់ស្តើង',
    descriptionEn: 'Minimalist one-page CV with ultra-clean section rules and subtle accent.',
    descriptionKm: 'គំរូមួយទំព័រសាមញ្ញជាមួយបន្ទាត់ស្តើងទំនើប។',
    categorySlug: 'minimal',
    industry: 'general',
    jobLevel: 'entry',
    style: 'minimal',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#27272a',
    accentColor: '#0d9488',
    layoutVariant: 'modern-accent-bar',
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
    isPremium: true,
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
    slug: 'studio-coral',
    nameEn: 'Studio Coral',
    nameKm: 'ស្ទូឌីយ៉ូខូរ៉ាល់',
    descriptionEn: 'Design-forward layout crafted for visual storytellers and brand designers.',
    descriptionKm: 'គំរូរចនាទាក់ទាញសម្រាប់អ្នករចនាម៉ូដ និងអ្នកផលិតមាតិកា។',
    categorySlug: 'creative',
    industry: 'marketing',
    jobLevel: 'mid',
    style: 'creative',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#7c2d12',
    accentColor: '#f97316',
    sidebarPosition: 'right',
    skillStyle: 'tags',
    layoutVariant: 'editorial-framed-ribbon',
    sidebarBgColor: '#fbe4d8',
    sidebarTextColor: '#431407',
  }),
  definePreset({
    slug: 'mekong-executive',
    nameEn: 'Mekong Executive',
    nameKm: 'មេគង្គថ្នាក់ដឹកនាំ',
    descriptionEn: 'Refined executive brief emphasizing board impact, strategy, and tenure.',
    descriptionKm: 'គំរូសម្រាប់នាយកប្រតិបត្តិ បង្ហាញយុទ្ធសាស្ត្រ និងស្នាដៃដឹកនាំ។',
    categorySlug: 'executive',
    industry: 'corporate',
    jobLevel: 'executive',
    style: 'executive',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#0f172a',
    accentColor: '#b45309',
  }),
  definePreset({
    slug: 'boardroom-serif',
    nameEn: 'Boardroom Classic',
    nameKm: 'ថ្នាក់ដឹកនាំបុរាណ',
    descriptionEn: 'Authoritative two-page layout designed for C-suite and senior directors.',
    descriptionKm: 'ប្លង់ពីរទំព័រផ្លូវការសម្រាប់ថ្នាក់ដឹកនាំជាន់ខ្ពស់។',
    categorySlug: 'executive',
    industry: 'finance',
    jobLevel: 'executive',
    style: 'executive',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e293b',
    accentColor: '#7c2d12',
  }),
  definePreset({
    slug: 'campus-starter',
    nameEn: 'Campus Starter',
    nameKm: 'និស្សិតចាប់ផ្តើម',
    descriptionEn: 'Education-first single-page resume built for university students and interns.',
    descriptionKm: 'គំរូមួយទំព័រផ្តោតលើការសិក្សាសម្រាប់និស្សិត និងកម្មសិក្សា។',
    categorySlug: 'student',
    industry: 'general',
    jobLevel: 'student',
    style: 'minimal',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e3a8a',
    accentColor: '#10b981',
    layoutVariant: 'modern-accent-bar',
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
    slug: 'fresh-grad-launchpad',
    nameEn: 'Grad Launchpad',
    nameKm: 'និស្សិតបញ្ចប់ការសិក្សា',
    descriptionEn: 'Clear entry-level CV putting projects, internships, and skills up front.',
    descriptionKm: 'គំរូសម្រាប់អ្នកទើបបញ្ចប់ការសិក្សា បង្ហាញជំនាញ និងកម្មសិក្សា។',
    categorySlug: 'fresh-graduate',
    industry: 'general',
    jobLevel: 'entry',
    style: 'modern',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1d4ed8',
    accentColor: '#38bdf8',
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
    slug: 'scholar-cv',
    nameEn: 'Scholar Academic CV',
    nameKm: 'ប្រវត្តិរូបសិក្សាធិការ',
    descriptionEn: 'Comprehensive academic CV supporting publications, research, and awards.',
    descriptionKm: 'គំរូសិក្សាធិការសម្រាប់ការស្រាវជ្រាវ និងការបោះពុម្ពផ្សាយ។',
    categorySlug: 'academic',
    industry: 'academic',
    jobLevel: 'mid',
    style: 'academic',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1f2937',
    accentColor: '#4b5563',
  }),
  definePreset({
    slug: 'faculty-fellow',
    nameEn: 'Faculty & Research Fellow',
    nameKm: 'សាស្ត្រាចារ្យ និងអ្នកស្រាវជ្រាវ',
    descriptionEn: 'Multi-page scholarly layout tailored for grants, lectures, and fellowships.',
    descriptionKm: 'គំរូសម្រាប់សាស្ត្រាចារ្យ និងអាហារូបករណ៍ស្រាវជ្រាវ។',
    categorySlug: 'academic',
    industry: 'academic',
    jobLevel: 'senior',
    style: 'academic',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e293b',
    accentColor: '#0369a1',
    headerStyle: 'centered',
    layoutVariant: 'executive-serif',
  }),
  definePreset({
    slug: 'dev-stack-pro',
    nameEn: 'Dev Stack Pro',
    nameKm: 'អ្នកអភិវឌ្ឍន៍កម្មវិធី',
    descriptionEn: 'Developer-focused layout highlighting tech stacks, GitHub, and system impact.',
    descriptionKm: 'គំរូសម្រាប់វិស្វករកម្មវិធី បង្ហាញបច្ចេកវិទ្យា និងគម្រោង។',
    categorySlug: 'it-software',
    industry: 'tech',
    jobLevel: 'mid',
    style: 'modern',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#0f172a',
    accentColor: '#0284c7',
    skillStyle: 'tags',
  }),
  definePreset({
    slug: 'silicon-two-col',
    nameEn: 'Silicon Two-Column',
    nameKm: 'បច្ចេកវិទ្យាជួរឈរពីរ',
    descriptionEn: 'Compact two-column software resume with structured technology tags.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់វិស័យ IT និងវិស្វកម្មកម្មវិធី។',
    categorySlug: 'it-software',
    industry: 'tech',
    jobLevel: 'senior',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#09090b',
    accentColor: '#22c55e',
    skillStyle: 'tags',
    layoutVariant: 'sidebar-header-pills',
  }),
  definePreset({
    slug: 'civil-blueprint',
    nameEn: 'Engineering Blueprint',
    nameKm: 'ប្លង់វិស្វកម្ម',
    descriptionEn: 'Precision layout for civil, electrical, and mechanical engineers.',
    descriptionKm: 'គំរូសម្រាប់វិស្វករសំណង់ អគ្គិសនី និងមេកានិក។',
    categorySlug: 'engineering',
    industry: 'engineering',
    jobLevel: 'mid',
    style: 'professional',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e293b',
    accentColor: '#ea580c',
    layoutVariant: 'modern-accent-bar',
  }),
  definePreset({
    slug: 'growth-marketer',
    nameEn: 'Growth Marketer',
    nameKm: 'អ្នកទីផ្សារឌីជីថល',
    descriptionEn: 'Metric-driven marketing resume highlighting campaign ROI and channels.',
    descriptionKm: 'គំរូសម្រាប់អ្នកទីផ្សារ បង្ហាញលទ្ធផលយុទ្ធនាការច្បាស់។',
    categorySlug: 'marketing',
    industry: 'marketing',
    jobLevel: 'mid',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#3b0764',
    accentColor: '#a855f7',
    headerStyle: 'banner',
    layoutVariant: 'banner-overlap-gray',
    sidebarBgColor: '#f3e8ff',
    sidebarTextColor: '#2e1065',
  }),
  definePreset({
    slug: 'ledger-finance',
    nameEn: 'Ledger Finance',
    nameKm: 'គណនេយ្យ និងហិរញ្ញវត្ថុ',
    descriptionEn: 'Crisp conservative format built for banking, audit, and accounting roles.',
    descriptionKm: 'គំរូផ្លូវការសម្រាប់ធនាគារ សវនកម្ម និងគណនេយ្យ។',
    categorySlug: 'finance',
    industry: 'finance',
    jobLevel: 'mid',
    style: 'corporate',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#064e3b',
    accentColor: '#059669',
    layoutVariant: 'executive-serif',
  }),
  definePreset({
    slug: 'clinical-care',
    nameEn: 'Clinical Care',
    nameKm: 'វេជ្ជសាស្ត្រ និងថែទាំសុខភាព',
    descriptionEn: 'Structured medical CV highlighting licenses, rotations, and clinical skills.',
    descriptionKm: 'គំរូសម្រាប់គ្រូពេទ្យ គិលានុបដ្ឋាយិកា និងបុគ្គលិកសុខាភិបាល។',
    categorySlug: 'healthcare',
    industry: 'healthcare',
    jobLevel: 'mid',
    style: 'professional',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#0c4a6e',
    accentColor: '#0ea5e9',
    layoutVariant: 'modern-accent-bar',
  }),
  definePreset({
    slug: 'ngo-impact',
    nameEn: 'NGO & Development Impact',
    nameKm: 'អង្គការ និងការអភិវឌ្ឍន៍',
    descriptionEn: 'Tailored for Cambodian & international NGOs focusing on programs and donors.',
    descriptionKm: 'គំរូសម្រាប់អង្គការជាតិ និងអន្តរជាតិ បង្ហាញគម្រោង និងផលប៉ះពាល់។',
    categorySlug: 'ngo',
    industry: 'ngo',
    jobLevel: 'mid',
    style: 'professional',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#14532d',
    accentColor: '#16a34a',
    layoutVariant: 'modern-accent-bar',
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
  definePreset({
    slug: 'public-service-kh',
    nameEn: 'Public Service Standard',
    nameKm: 'រដ្ឋបាលសាធារណៈស្តង់ដារ',
    descriptionEn: 'Formal bilingual civil-service format with clean photo and credentials block.',
    descriptionKm: 'គំរូផ្លូវការពីរភាសាសម្រាប់មន្ត្រីរាជការ និងស្ថាប័នសាធារណៈ។',
    categorySlug: 'government',
    industry: 'government',
    jobLevel: 'all',
    style: 'corporate',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e3a8a',
    accentColor: '#dc2626',
    headerStyle: 'centered',
    layoutVariant: 'academic-centered',
  }),
  definePreset({
    slug: 'global-europass-clean',
    nameEn: 'Global International Clean',
    nameKm: 'ស្តង់ដារអន្តរជាតិស្អាត',
    descriptionEn: 'International-ready format built for overseas jobs, scholarships, and embassies.',
    descriptionKm: 'គំរូស្តង់ដារអន្តរជាតិសម្រាប់ការងារក្រៅប្រទេស និងអាហារូបករណ៍។',
    categorySlug: 'international',
    industry: 'general',
    jobLevel: 'all',
    style: 'professional',
    columns: 1,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1e293b',
    accentColor: '#2563eb',
    layoutVariant: 'modern-accent-bar',
  }),
  definePreset({
    slug: 'remote-async',
    nameEn: 'Remote Async Pro',
    nameKm: 'ការងារពីចម្ងាយវិជ្ជាជីវៈ',
    descriptionEn: 'Highlights timezone flexibility, distributed collaboration, and async outcomes.',
    descriptionKm: 'គំរូសម្រាប់ការងារពីចម្ងាយជាមួយក្រុមការងារអន្តរជាតិ។',
    categorySlug: 'remote-work',
    industry: 'tech',
    jobLevel: 'mid',
    style: 'minimal',
    columns: 1,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: false,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#0f172a',
    accentColor: '#06b6d4',
    headerStyle: 'centered',
    layoutVariant: 'academic-centered',
  }),
  definePreset({
    slug: 'freelance-portfolio',
    nameEn: 'Freelance Consultant',
    nameKm: 'អ្នកប្រឹក្សា និងធ្វើការឯករាជ្យ',
    descriptionEn: 'Client-focused two-column layout spotlighting engagements, skills, and links.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់អ្នកធ្វើការឯករាជ្យ និងទីប្រឹក្សាគម្រោង។',
    categorySlug: 'freelancer',
    industry: 'general',
    jobLevel: 'mid',
    style: 'creative',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: true,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1f2937',
    accentColor: '#8b5cf6',
    skillStyle: 'tags',
    layoutVariant: 'navy-sidebar-badges',
  }),
];

const PRESET_BY_SLUG = new Map<string, TemplatePreset>(
  TEMPLATE_PRESETS.map((preset) => [preset.slug, preset]),
);

/** Resolves a template preset by slug/engineKey, falling back to classic-clean. */
export function getTemplatePreset(key?: string | null): TemplatePreset {
  if (key) {
    const found = PRESET_BY_SLUG.get(key);
    if (found) {
      return found;
    }
  }
  return PRESET_BY_SLUG.get('classic-clean')!;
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
