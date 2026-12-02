'use client';

import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Input, Label } from '@cv-builder/ui';
import {
  mergeResumeThemeConfig,
  type PartialResumeThemeConfig,
  type ResumeThemeConfig,
  type ThemeDividerStyle,
  type ThemeSkillStyle,
} from '@cv-builder/resume-schema';
import { getTemplatePreset, resolveTemplateTheme } from '@cv-builder/template-engine';
import { useI18n } from '@/i18n/context';

interface ThemeCustomizerProps {
  theme: ResumeThemeConfig;
  templateKey?: string | null;
  onChange: (next: ResumeThemeConfig) => void;
}

const FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans + Noto Sans Khmer', value: 'Plus Jakarta Sans, Noto Sans Khmer, sans-serif' },
  { label: 'Noto Sans Khmer + System Sans', value: 'Noto Sans Khmer, system-ui, sans-serif' },
  { label: 'Georgia + Noto Sans Khmer (Serif)', value: 'Georgia, Noto Sans Khmer, serif' },
  { label: 'Inter + Noto Sans Khmer', value: 'Inter, Noto Sans Khmer, sans-serif' },
];

/** Visual customization controls bound strictly to ResumeThemeConfig without mutating content JSON. */
export function ThemeCustomizer({ theme, templateKey, onChange }: ThemeCustomizerProps): React.JSX.Element {
  const { messages } = useI18n();
  const { theme: t } = messages.builder;

  function patch(partial: PartialResumeThemeConfig): void {
    onChange(mergeResumeThemeConfig(partial, theme));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">{t.title}</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange(resolveTemplateTheme(getTemplatePreset(templateKey)))}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.reset}</span>
        </Button>
      </div>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.layout}</h3>
        <div className="grid grid-cols-2 gap-2">
          {(['single-column', 'two-column'] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              variant={theme.layout === mode ? 'default' : 'outline'}
              size="sm"
              onClick={() => patch({ layout: mode })}
            >
              {mode === 'single-column' ? t.singleColumn : t.twoColumn}
            </Button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.colors}</h3>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ['primary', t.primaryColor],
              ['secondary', t.secondaryColor],
              ['accent', t.accentColor],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={`color-${key}`}>{label}</Label>
              <Input
                id={`color-${key}`}
                type="color"
                value={theme.colors[key]}
                onChange={(e) => patch({ colors: { [key]: e.target.value } })}
                className="h-10 cursor-pointer p-1"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.typography}</h3>
        <div className="space-y-1.5">
          <Label htmlFor="theme-font">{t.fontFamily}</Label>
          <select
            id="theme-font"
            value={theme.typography.fontFamily}
            onChange={(e) => patch({ typography: { fontFamily: e.target.value } })}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            {FONT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor="theme-font-size">{t.fontSize}</Label>
            <Input
              id="theme-font-size"
              type="number"
              min={8}
              max={18}
              step={0.5}
              value={theme.typography.fontSize}
              onChange={(e) => patch({ typography: { fontSize: Number(e.target.value) || 11 } })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="theme-heading-size">{t.headingSize}</Label>
            <Input
              id="theme-heading-size"
              type="number"
              min={12}
              max={32}
              step={1}
              value={theme.typography.headingSize}
              onChange={(e) => patch({ typography: { headingSize: Number(e.target.value) || 16 } })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="theme-line-spacing">{t.lineSpacing}</Label>
            <Input
              id="theme-line-spacing"
              type="number"
              min={1}
              max={2.5}
              step={0.05}
              value={theme.typography.lineSpacing}
              onChange={(e) => patch({ typography: { lineSpacing: Number(e.target.value) || 1.45 } })}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.spacing}</h3>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor="theme-sec-gap">{t.sectionSpacing}</Label>
            <Input
              id="theme-sec-gap"
              type="number"
              min={4}
              max={40}
              value={theme.spacing.sectionSpacing}
              onChange={(e) => patch({ spacing: { sectionSpacing: Number(e.target.value) || 16 } })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="theme-margins">{t.margins}</Label>
            <Input
              id="theme-margins"
              type="number"
              min={8}
              max={40}
              value={theme.spacing.margins}
              onChange={(e) => patch({ spacing: { margins: Number(e.target.value) || 20 } })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="theme-col-ratio">{t.columnRatio}</Label>
            <Input
              id="theme-col-ratio"
              type="number"
              min={20}
              max={60}
              disabled={theme.layout !== 'two-column'}
              value={theme.spacing.columnRatio}
              onChange={(e) => patch({ spacing: { columnRatio: Number(e.target.value) || 35 } })}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.display}</h3>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={theme.display.showPhoto}
              onChange={(e) => patch({ display: { showPhoto: e.target.checked } })}
            />
            <span>{t.showPhoto}</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={theme.display.showIcons}
              onChange={(e) => patch({ display: { showIcons: e.target.checked } })}
            />
            <span>{t.showIcons}</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="theme-divider">{t.dividerStyle}</Label>
            <select
              id="theme-divider"
              value={theme.display.dividerStyle}
              onChange={(e) => patch({ display: { dividerStyle: e.target.value as ThemeDividerStyle } })}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {(['none', 'line', 'accent', 'dotted'] as const).map((style) => (
                <option key={style} value={style}>
                  {t.dividers[style]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="theme-skill-style">{t.skillStyle}</Label>
            <select
              id="theme-skill-style"
              value={theme.display.skillStyle}
              onChange={(e) => patch({ display: { skillStyle: e.target.value as ThemeSkillStyle } })}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {(['tags', 'bars', 'dots', 'list'] as const).map((style) => (
                <option key={style} value={style}>
                  {t.skills[style]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}
