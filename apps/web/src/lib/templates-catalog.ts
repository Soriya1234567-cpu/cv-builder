import { TEMPLATE_PRESETS, type TemplatePreset } from '@cv-builder/template-engine';
import type {
  SupportedLocale,
  TemplateCatalogItem,
  TemplateCategorySummary,
  TemplateFilterQuery,
} from '@cv-builder/types';

function formatCategoryName(slug: string): string {
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function presetToCatalogItem(preset: TemplatePreset): TemplateCatalogItem {
  const languages: SupportedLocale[] = [];
  if (preset.supportsEnglish) languages.push('en');
  if (preset.supportsKhmer) languages.push('km');

  return {
    id: preset.slug,
    slug: preset.slug,
    nameEn: preset.nameEn,
    nameKm: preset.nameKm,
    descriptionEn: preset.descriptionEn,
    descriptionKm: preset.descriptionKm,
    category: {
      slug: preset.categorySlug,
      nameEn: formatCategoryName(preset.categorySlug),
      nameKm: null,
    },
    industry: preset.industry,
    jobLevel: preset.jobLevel,
    style: preset.style,
    columns: preset.columns,
    pageTarget: preset.recommendedPages,
    atsCompatible: preset.isAtsFriendly,
    hasPhoto: preset.supportsPhoto,
    languages,
    isPremium: preset.isPremium,
    isPublished: true,
    engineKey: preset.engineKey,
    tags: [preset.style, preset.industry, preset.isAtsFriendly ? 'ats' : 'visual'],
    thumbnailUrl: null,
    layoutConfig: {
      headerStyle: preset.headerStyle,
      sidebarPosition: preset.sidebarPosition,
      dividerStyle: preset.dividerStyle,
      skillStyle: preset.skillStyle,
    },
  };
}

export const LOCAL_TEMPLATE_CATALOG: TemplateCatalogItem[] = TEMPLATE_PRESETS.map(presetToCatalogItem);

export const LOCAL_TEMPLATE_CATEGORIES: TemplateCategorySummary[] = Array.from(
  new Map(
    LOCAL_TEMPLATE_CATALOG.filter((item) => item.category).map((item) => [
      item.category!.slug,
      item.category!,
    ]),
  ).values(),
);

/** Filters a template catalog list client-side when API is unavailable or for instant picker filtering. */
export function filterTemplatesLocally(
  items: TemplateCatalogItem[],
  query: TemplateFilterQuery,
): TemplateCatalogItem[] {
  const search = query.search?.trim().toLowerCase() ?? '';
  return items.filter((item) => {
    if (query.category && item.category?.slug !== query.category) return false;
    if (query.jobLevel && query.jobLevel !== 'all' && item.jobLevel !== query.jobLevel && item.jobLevel !== 'all') {
      return false;
    }
    if (query.columns !== undefined && item.columns !== query.columns) return false;
    if (query.atsCompatible !== undefined && item.atsCompatible !== query.atsCompatible) return false;
    if (query.hasPhoto !== undefined && item.hasPhoto !== query.hasPhoto) return false;
    if (query.pageTarget !== undefined && item.pageTarget !== query.pageTarget) return false;
    if (query.isPremium !== undefined && item.isPremium !== query.isPremium) return false;
    if (query.languages?.length) {
      for (const lang of query.languages) {
        if (!item.languages.includes(lang)) return false;
      }
    }
    if (search) {
      const hay = [
        item.nameEn,
        item.nameKm ?? '',
        item.descriptionEn ?? '',
        item.industry,
        item.style,
        item.slug,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

/** Resolves a template item by database id, slug, or engineKey. */
export function findTemplateItem(
  items: TemplateCatalogItem[],
  idOrSlug?: string | null,
): TemplateCatalogItem | undefined {
  if (!idOrSlug) return undefined;
  return items.find((item) => item.id === idOrSlug || item.slug === idOrSlug || item.engineKey === idOrSlug);
}
