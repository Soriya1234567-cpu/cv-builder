'use client';

import * as React from 'react';
import type { ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';
import { renderResumeHtml } from '@cv-builder/template-engine';
import { useI18n } from '@/i18n/context';

interface ResumePreviewProps {
  document: ResumeDocument;
  theme: ResumeThemeConfig;
  templateKey?: string | null;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

/**
 * Real-time A4 preview powered directly by @cv-builder/template-engine so
 * browser live preview matches Playwright PDF rendering across all 32 templates.
 */
export function ResumePreview({
  document,
  theme,
  templateKey,
  iframeRef,
}: ResumePreviewProps): React.JSX.Element {
  const { messages } = useI18n();

  const rendered = React.useMemo(
    () =>
      renderResumeHtml({
        document,
        templateKey: templateKey ?? 'classic-clean',
        themeConfig: theme,
        includeFontLinks: true,
      }),
    [document, templateKey, theme],
  );

  return (
    <div className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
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
