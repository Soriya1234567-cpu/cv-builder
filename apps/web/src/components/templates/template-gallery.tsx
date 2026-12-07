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

function MiniatureTimeline({
  primaryColor,
  hollow,
}: {
  primaryColor: string;
  hollow: boolean;
}): React.JSX.Element {
  return (
    <div className="space-y-1.5 border-l border-slate-300 pl-2">
      {[0, 1].map((row) => (
        <div key={row} className="relative space-y-0.5">
          <span
            className="absolute -left-[11px] top-0.5 h-1.5 w-1.5 rounded-full border"
            style={{
              borderColor: primaryColor,
              backgroundColor: hollow ? '#ffffff' : primaryColor,
            }}
          />
          <div className="h-1 w-3/4 rounded-sm bg-slate-700/75" />
          <div className="h-1 w-full rounded-sm bg-slate-300" />
        </div>
      ))}
    </div>
  );
}

function MiniatureSidebarBody({
  dark,
  pillHeading,
  ribbonHeading,
  primaryColor,
  accentColor,
  textLight,
}: {
  dark: boolean;
  pillHeading: boolean;
  ribbonHeading: boolean;
  primaryColor: string;
  accentColor: string;
  textLight: boolean;
}): React.JSX.Element {
  const barTone = textLight ? 'bg-white/60' : 'bg-slate-600/50';
  const headingStyle: React.CSSProperties = pillHeading
    ? { backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: '9999px' }
    : ribbonHeading
      ? { backgroundColor: '#ffffff', borderRadius: '4px' }
      : { borderBottom: `1px solid ${textLight ? 'rgba(255,255,255,0.45)' : primaryColor}` };

  return (
    <div className="space-y-2">
      {[0, 1].map((idx) => (
        <div key={idx} className="space-y-1">
          <div className="px-1 py-0.5" style={headingStyle}>
            <div
              className={`h-1 w-8 rounded-sm ${textLight && !ribbonHeading ? 'bg-white/90' : ''}`}
              style={!textLight || ribbonHeading ? { backgroundColor: idx === 0 ? primaryColor : accentColor } : undefined}
            />
          </div>
          <div className={`h-1 w-full rounded-sm ${barTone}`} />
          <div className={`h-1 w-4/5 rounded-sm ${barTone}`} />
          {dark && idx === 1 && (
            <div className="flex gap-1 pt-0.5">
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className="h-1 w-1 rounded-full"
                  style={{ backgroundColor: dot < 3 ? '#ffffff' : 'rgba(255,255,255,0.3)' }}
                />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function TemplateMiniature({ slug, hasPhoto }: { slug: string; hasPhoto: boolean }): React.JSX.Element {
  const preset = getTemplatePreset(slug);
  const variant = preset.layoutVariant;
  const isRight = preset.sidebarPosition === 'right';
  const colsClass = isRight ? 'grid-cols-[1.6fr_1fr]' : 'grid-cols-[1fr_1.6fr]';

  if (variant === 'banner-overlap-gray') {
    return (
      <div
        className="flex aspect-[210/140] w-full flex-col overflow-hidden rounded-md border border-slate-200 bg-white shadow-inner"
        aria-hidden="true"
      >
        <div
          className={`flex h-7 items-center px-2.5 ${hasPhoto && !isRight ? 'pl-[42%]' : ''}`}
          style={{ backgroundColor: preset.primaryColor }}
        >
          <div className="space-y-1">
            <div className="h-1.5 w-16 rounded-sm bg-white/90" />
            <div className="h-1 w-10 rounded-sm" style={{ backgroundColor: preset.accentColor }} />
          </div>
        </div>
        <div className={`grid flex-1 ${colsClass}`}>
          <div
            className={`p-2 ${isRight ? 'order-2' : 'order-1'}`}
            style={{ backgroundColor: preset.sidebarBgColor }}
          >
            {hasPhoto && (
              <div className="mx-auto -mt-5 mb-1.5 h-7 w-7 rounded-full border-2 border-white bg-slate-300 shadow-sm" />
            )}
            <MiniatureSidebarBody
              dark={false}
              pillHeading={false}
              ribbonHeading={false}
              primaryColor={preset.primaryColor}
              accentColor={preset.accentColor}
              textLight={false}
            />
          </div>
          <div className={`space-y-1.5 p-2 ${isRight ? 'order-1' : 'order-2'}`}>
            <div className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: preset.primaryColor }} />
              <div className="h-1.5 w-12 rounded-sm" style={{ backgroundColor: preset.primaryColor }} />
            </div>
            <MiniatureTimeline primaryColor={preset.primaryColor} hollow />
          </div>
        </div>
      </div>
    );
  }

  if (preset.columns === 2) {
    const isDarkSidebar = preset.sidebarBgMode === 'primary';
    const isAccentSidebar = preset.sidebarBgMode === 'accent';
    const isSidebarHeader = variant === 'sidebar-header-pills';
    const isEditorial = variant === 'editorial-framed-ribbon';
    const isDarkRightHeader = variant === 'accent-strip-dark-header';
    const isBadges = variant === 'navy-sidebar-badges';
    const hollow = preset.timelineStyle === 'hollow-dots';

    return (
      <div
        className={`grid aspect-[210/140] w-full overflow-hidden rounded-md border border-slate-200 bg-white shadow-inner ${colsClass}`}
        aria-hidden="true"
      >
        <div
          className={`space-y-1.5 p-2 ${isRight ? 'order-2' : 'order-1'}`}
          style={{ backgroundColor: preset.sidebarBgColor }}
        >
          {hasPhoto && (
            <div
              className={`mx-auto ${
                preset.photoShape === 'framed-square'
                  ? 'h-8 w-7 rounded-sm border border-slate-500/40 bg-white p-0.5'
                  : 'h-7 w-7 rounded-full border-2 border-white/85 bg-slate-200/80'
              }`}
            >
              {preset.photoShape === 'framed-square' && <div className="h-full w-full bg-slate-300" />}
            </div>
          )}
          {isSidebarHeader && (
            <div className="space-y-0.5 border-b border-white/20 pb-1 text-center">
              <div className="mx-auto h-1.5 w-12 rounded-sm bg-white/95" />
              <div className="mx-auto h-1 w-8 rounded-sm bg-white/60" />
            </div>
          )}
          <MiniatureSidebarBody
            dark={isDarkSidebar}
            pillHeading={isSidebarHeader}
            ribbonHeading={isEditorial}
            primaryColor={preset.primaryColor}
            accentColor={isAccentSidebar ? '#111827' : preset.accentColor}
            textLight={isDarkSidebar}
          />
        </div>

        <div className={`space-y-1.5 ${isDarkRightHeader ? '' : 'p-2'} ${isRight ? 'order-1' : 'order-2'}`}>
          {!isSidebarHeader && (
            <div
              className={isDarkRightHeader ? 'px-2.5 py-2' : 'pb-1'}
              style={
                isDarkRightHeader
                  ? { backgroundColor: preset.primaryColor, borderBottom: `2px solid ${preset.accentColor}` }
                  : { borderBottom: `1px solid ${isEditorial ? preset.sidebarBgColor : '#e2e8f0'}` }
              }
            >
              <div
                className={`h-2 w-20 rounded-sm ${isDarkRightHeader ? 'bg-white' : ''}`}
                style={!isDarkRightHeader ? { backgroundColor: preset.primaryColor } : undefined}
              />
              <div
                className="mt-1 h-1 w-12 rounded-sm"
                style={{ backgroundColor: isDarkRightHeader ? preset.accentColor : preset.accentColor }}
              />
            </div>
          )}

          <div className={isDarkRightHeader ? 'space-y-1.5 px-2.5' : 'space-y-1.5'}>
            <div
              className={`flex items-center gap-1 ${isSidebarHeader ? 'rounded-full bg-slate-100 px-1.5 py-0.5' : ''} ${isEditorial ? 'rounded px-1.5 py-0.5' : ''}`}
              style={isEditorial ? { backgroundColor: preset.sidebarBgColor } : undefined}
            >
              {(isBadges || isSidebarHeader) && (
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: preset.primaryColor }} />
              )}
              <div className="h-1.5 w-14 rounded-sm" style={{ backgroundColor: preset.primaryColor }} />
            </div>
            <MiniatureTimeline primaryColor={preset.primaryColor} hollow={hollow} />
          </div>
        </div>
      </div>
    );
  }

  const isExecutive = variant === 'executive-serif';
  const isModernBar = variant === 'modern-accent-bar';
  const isAcademic = variant === 'academic-centered' || preset.headerStyle === 'centered';

  return (
    <div
      className="aspect-[210/140] w-full overflow-hidden rounded-md border border-slate-200 bg-white p-2.5 text-[9px] shadow-inner"
      aria-hidden="true"
    >
      <div
        className={`mb-2 px-2 py-1.5 ${isAcademic ? 'text-center' : ''}`}
        style={
          isModernBar
            ? { backgroundColor: '#f8fafc', borderLeft: `4px solid ${preset.accentColor}` }
            : isExecutive
              ? { borderBottom: `3px double ${preset.accentColor}` }
              : isAcademic
                ? { borderTop: `2px solid ${preset.primaryColor}`, borderBottom: `1px solid ${preset.primaryColor}` }
                : { backgroundColor: '#f8fafc', borderBottom: `2px solid ${preset.accentColor}` }
        }
      >
        <div className={`flex items-center justify-between gap-2 ${isAcademic ? 'flex-col' : ''}`}>
          <div className={isAcademic ? 'mx-auto flex flex-col items-center' : ''}>
            <div className="h-2 w-20 rounded-sm" style={{ backgroundColor: preset.primaryColor }} />
            <div className="mt-1 h-1.5 w-14 rounded-sm" style={{ backgroundColor: preset.accentColor }} />
          </div>
          {hasPhoto && (
            <div className="h-5 w-5 shrink-0 rounded-full border border-slate-300 bg-slate-200/80" />
          )}
        </div>
      </div>

      <div className="space-y-2 px-1">
        <div className="space-y-1">
          <div className="h-1.5 w-16 rounded-sm" style={{ backgroundColor: preset.primaryColor }} />
          <div
            className={`space-y-1 ${isExecutive ? 'border-l-2 pl-1.5' : ''}`}
            style={isExecutive ? { borderColor: preset.accentColor } : undefined}
          >
            <div className="h-1 w-full rounded-sm bg-slate-300" />
            <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
          </div>
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-14 rounded-sm" style={{ backgroundColor: preset.accentColor }} />
          {isModernBar ? (
            <MiniatureTimeline primaryColor={preset.primaryColor} hollow />
          ) : (
            <>
              <div className="h-1 w-full rounded-sm bg-slate-300" />
              <div className="h-1 w-3/4 rounded-sm bg-slate-200" />
            </>
          )}
        </div>
      </div>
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
