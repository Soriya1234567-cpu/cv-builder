'use client';

import * as React from 'react';
import type { ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';
import { renderResumeHtml } from '@cv-builder/template-engine';
import { useI18n } from '@/i18n/context';

interface ResumePreviewProps {
  document: ResumeDocument;
  theme: ResumeThemeConfig;
  templateKey?: string | null;
  watermarked?: boolean;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

/**
 * Real-time A4 preview powered directly by @cv-builder/template-engine so
 * browser live preview matches Playwright PDF rendering across all 6 curated templates.
 */
export function ResumePreview({
  document,
  theme,
  templateKey,
  watermarked = false,
  iframeRef,
}: ResumePreviewProps): React.JSX.Element {
  const { messages } = useI18n();

  const rendered = React.useMemo(
    () =>
      renderResumeHtml({
        document,
        templateKey: templateKey ?? 'corporate-navy',
        themeConfig: theme,
        includeFontLinks: true,
        watermarked,
      }),
    [document, templateKey, theme, watermarked],
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-slate-900/5">
      <div className="aspect-[210/297] w-full bg-white">
        <iframe
          ref={iframeRef}
          title={messages.builder.previewHeading}
          srcDoc={rendered.fullHtml}
          sandbox="allow-same-origin allow-modals"
          className="h-full w-full border-0 bg-white"
        />
      </div>
    </div>
  );
}
