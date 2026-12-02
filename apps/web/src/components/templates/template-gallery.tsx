'use client';

import * as React from 'react';
import { Check, Search } from 'lucide-react';
import { getTemplatePreset } from '@cv-builder/template-engine';
import type {
  SupportedLocale,
  TemplateCatalogItem,
  TemplateCategorySummary,
  TemplateFilterQuery,
  TemplateJobLevel,
} from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { templatesApi } from '@/lib/api-client';
import {
  filterTemplatesLocally,
  LOCAL_TEMPLATE_CATALOG,
  LOCAL_TEMPLATE_CATEGORIES,
} from '@/lib/templates-catalog';

interface TemplateGalleryProps {
  selectedSlug?: string | null;
  compact?: boolean;
  hasActiveSubscription?: boolean;
  unlockedSlugs?: string[];
  onSelect: (template: TemplateCatalogItem) => void;
}

const JOB_LEVELS: TemplateJobLevel[] = ['all', 'student', 'entry', 'mid', 'senior', 'executive'];

function TemplateMiniature({ slug, hasPhoto }: { slug: string; hasPhoto: boolean }): React.JSX.Element {
  const preset = getTemplatePreset(slug);
  const isBanner = preset.headerStyle === 'banner';
  const isCentered = preset.headerStyle === 'centered';
  const isTwoCol = preset.columns === 2;

  return (
    <div
      className="aspect-[210/140] w-full overflow-hidden rounded-md border border-slate-200 bg-white p-2.5 text-[9px] shadow-inner"
      aria-hidden="true"
    >
      <div
        className={`mb-2 rounded px-2 py-1.5 ${isCentered ? 'text-center' : ''}`}
        style={{
          backgroundColor: isBanner ? preset.primaryColor : '#f8fafc',
          color: isBanner ? '#ffffff' : preset.primaryColor,
          borderBottom: isBanner ? 'none' : `2px solid ${preset.accentColor}`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className={isCentered ? 'mx-auto' : ''}>
            <div className="h-2 w-20 rounded-sm bg-current opacity-85" />
            <div
              className="mt-1 h-1.5 w-14 rounded-sm"
              style={{ backgroundColor: isBanner ? '#cbd5e1' : preset.accentColor }}
            />
          </div>
          {hasPhoto && (
            <div className="h-5 w-5 shrink-0 rounded-full border border-current/30 bg-slate-200/70" />
          )}
        </div>
      </div>

      {isTwoCol ? (
        <div
          className={`grid gap-2 ${
            preset.sidebarPosition === 'right' ? 'grid-cols-[1.6fr_1fr]' : 'grid-cols-[1fr_1.6fr]'
          }`}
        >
          <div className="space-y-1.5 rounded bg-slate-50 p-1.5">
            <div className="h-1.5 w-10 rounded-sm" style={{ backgroundColor: preset.accentColor }} />
            <div className="h-1 w-full rounded-sm bg-slate-300" />
            <div className="h-1 w-4/5 rounded-sm bg-slate-300" />
            <div className="h-1 w-3/4 rounded-sm bg-slate-300" />
          </div>
          <div className="space-y-1.5 p-1">
            <div className="h-1.5 w-14 rounded-sm" style={{ backgroundColor: preset.primaryColor }} />
            <div className="h-1 w-full rounded-sm bg-slate-300" />
            <div className="h-1 w-5/6 rounded-sm bg-slate-300" />
            <div className="h-1 w-4/5 rounded-sm bg-slate-300" />
          </div>
        </div>
      ) : (
        <div className="space-y-2 px-1">
          <div className="space-y-1">
            <div className="h-1.5 w-16 rounded-sm" style={{ backgroundColor: preset.primaryColor }} />
            <div className="h-1 w-full rounded-sm bg-slate-300" />
            <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 w-14 rounded-sm" style={{ backgroundColor: preset.accentColor }} />
            <div className="h-1 w-full rounded-sm bg-slate-300" />
            <div className="h-1 w-3/4 rounded-sm bg-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
}

/** Filterable 32+ template marketplace and in-builder template switcher. */
export function TemplateGallery({
  selectedSlug,
  compact = false,
  hasActiveSubscription = false,
  unlockedSlugs = [],
  onSelect,
}: TemplateGalleryProps): React.JSX.Element {
  const { locale, messages } = useI18n();
  const { templates: t } = messages;

  const [catalog, setCatalog] = React.useState<TemplateCatalogItem[]>(LOCAL_TEMPLATE_CATALOG);
  const [categories, setCategories] = React.useState<TemplateCategorySummary[]>(
    LOCAL_TEMPLATE_CATEGORIES,
  );
  const [query, setQuery] = React.useState<TemplateFilterQuery>({});

  React.useEffect(() => {
    let cancelled = false;
    templatesApi
      .list(query)
      .then((res) => {
        if (cancelled) return;
        if (res.templates.length > 0 || Object.keys(query).length > 0) {
          setCatalog(res.templates);
          if (res.categories.length > 0) {
            setCategories(res.categories);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCatalog(filterTemplatesLocally(LOCAL_TEMPLATE_CATALOG, query));
          setCategories(LOCAL_TEMPLATE_CATEGORIES);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  function updateQuery(patch: Partial<TemplateFilterQuery>): void {
    setQuery((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            value={query.search ?? ''}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            onChange={(e) => updateQuery({ search: e.target.value || undefined })}
            className="pl-9"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label={t.allCategories}
            value={query.category ?? ''}
            onChange={(e) => updateQuery({ category: e.target.value || undefined })}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            <option value="">{t.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {locale === 'km' && cat.nameKm ? cat.nameKm : cat.nameEn}
              </option>
            ))}
          </select>

          <select
            aria-label={t.allLevels}
            value={query.jobLevel ?? 'all'}
            onChange={(e) =>
              updateQuery({
                jobLevel: e.target.value === 'all' ? undefined : (e.target.value as TemplateJobLevel),
              })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            {JOB_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl === 'all' ? t.allLevels : lvl.charAt(0).toUpperCase() + lvl.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label={t.allColumns}
            value={query.columns ? String(query.columns) : ''}
            onChange={(e) =>
              updateQuery({ columns: e.target.value ? (Number(e.target.value) as 1 | 2) : undefined })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            <option value="">{t.allColumns}</option>
            <option value="1">{t.oneColumn}</option>
            <option value="2">{t.twoColumns}</option>
          </select>

          <select
            aria-label={t.allPages}
            value={query.pageTarget ? String(query.pageTarget) : ''}
            onChange={(e) =>
              updateQuery({ pageTarget: e.target.value ? (Number(e.target.value) as 1 | 2) : undefined })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            <option value="">{t.allPages}</option>
            <option value="1">{t.onePage}</option>
            <option value="2">{t.twoPages}</option>
          </select>

          <select
            aria-label={t.photoFilterAll}
            value={query.hasPhoto === undefined ? '' : query.hasPhoto ? 'yes' : 'no'}
            onChange={(e) =>
              updateQuery({
                hasPhoto: e.target.value === '' ? undefined : e.target.value === 'yes',
              })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            <option value="">{t.photoFilterAll}</option>
            <option value="yes">{t.photoSupported}</option>
            <option value="no">{t.noPhoto}</option>
          </select>

          <select
            aria-label={t.allLanguages}
            value={query.languages?.[0] ?? ''}
            onChange={(e) =>
              updateQuery({
                languages: e.target.value ? [e.target.value as SupportedLocale] : undefined,
              })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            <option value="">{t.allLanguages}</option>
            <option value="en">{t.englishOnly}</option>
            <option value="km">{t.khmerSupported}</option>
          </select>

          <select
            aria-label={t.allTiers}
            value={query.isPremium === undefined ? '' : query.isPremium ? 'pro' : 'free'}
            onChange={(e) =>
              updateQuery({
                isPremium: e.target.value === '' ? undefined : e.target.value === 'pro',
              })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          >
            <option value="">{t.allTiers}</option>
            <option value="free">{t.freeTier}</option>
            <option value="pro">{t.premiumTier}</option>
          </select>

          <label className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(query.atsCompatible)}
              onChange={(e) => updateQuery({ atsCompatible: e.target.checked ? true : undefined })}
            />
            <span>{t.atsOnly}</span>
          </label>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {catalog.length} {t.resultsCount}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setQuery({})}>
            {t.clearFilters}
          </Button>
        </div>
      </div>

      {catalog.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-slate-600">{t.noMatches}</CardContent>
        </Card>
      ) : (
        <div
          className={`grid gap-4 ${
            compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {catalog.map((item) => {
            const isSelected = selectedSlug === item.slug || selectedSlug === item.id;
            const isUnlocked =
              !item.isPremium || hasActiveSubscription || unlockedSlugs.includes(item.slug);
            const title = locale === 'km' && item.nameKm ? item.nameKm : item.nameEn;
            const desc = locale === 'km' && item.descriptionKm ? item.descriptionKm : item.descriptionEn;
            return (
              <Card
                key={item.slug}
                className={`flex flex-col justify-between transition-shadow hover:shadow-md ${
                  isSelected ? 'border-emerald-600 ring-2 ring-emerald-500/20' : ''
                }`}
              >
                <CardHeader className="space-y-2.5 p-4 pb-2">
                  <TemplateMiniature slug={item.engineKey || item.slug} hasPhoto={item.hasPhoto} />
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-sm font-semibold text-slate-900">{title}</CardTitle>
                    <Badge variant={item.isPremium && !isUnlocked ? 'warning' : 'default'}>
                      {!item.isPremium
                        ? t.freeBadge
                        : isUnlocked
                          ? t.unlockedBadge
                          : t.premiumBadge}
                    </Badge>
                  </div>
                  {desc && <p className="line-clamp-2 text-xs text-slate-600">{desc}</p>}
                </CardHeader>
                <CardContent className="space-y-3 p-4 pt-1">
                  <div className="flex flex-wrap gap-1">
                    {item.atsCompatible && <Badge variant="secondary">{t.atsBadge}</Badge>}
                    <Badge variant="outline">
                      {item.columns === 2 ? t.twoColumns : t.oneColumn}
                    </Badge>
                    <Badge variant="outline">{item.languages.join(' / ').toUpperCase()}</Badge>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isSelected ? 'secondary' : 'default'}
                    className="w-full"
                    onClick={() => onSelect(item)}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{isSelected ? t.selectedBadge : t.useTemplate}</span>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
