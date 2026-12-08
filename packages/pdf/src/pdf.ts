import { chromium, type Browser } from 'playwright';
import type { PartialResumeThemeConfig, ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';
import { renderResumeHtml } from '@cv-builder/template-engine';

export interface PdfRenderOptions {
  timeoutMs?: number;
  fontWaitMs?: number;
  includeFontLinks?: boolean;
  launchBrowser?: () => Promise<Browser>;
}

export interface RenderResumePdfInput {
  document: ResumeDocument;
  templateKey?: string | null;
  themeConfig?: PartialResumeThemeConfig | ResumeThemeConfig;
  watermarked?: boolean;
}

export interface RenderedPdfResult {
  buffer: Buffer;
  presetSlug: string;
  html: string;
}

async function waitForFonts(page: { evaluate: (fn: () => Promise<unknown>) => Promise<unknown> }, maxMs: number): Promise<void> {
  await Promise.race([
    page.evaluate(() => (typeof document !== 'undefined' && document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, maxMs)),
  ]);
}

/**
 * Renders complete A4 HTML/CSS to a selectable-text PDF buffer using headless Chromium.
 */
export async function renderHtmlToPdf(fullHtml: string, options: PdfRenderOptions = {}): Promise<Buffer> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const fontWaitMs = options.fontWaitMs ?? 2_000;
  const launch =
    options.launchBrowser ??
    (() =>
      chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      }));

  const browser = await launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(timeoutMs);
    await page.setContent(fullHtml, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await waitForFonts(page, fontWaitMs);
    await page.emulateMedia({ media: 'print' });

    const rawPdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
    return Buffer.from(rawPdf);
  } finally {
    await browser.close();
  }
}

/**
 * Renders structured resume JSON through template-engine and converts it to A4 PDF.
 */
export async function renderResumeToPdf(
  input: RenderResumePdfInput,
  options: PdfRenderOptions = {},
): Promise<RenderedPdfResult> {
  const rendered = renderResumeHtml({
    document: input.document,
    templateKey: input.templateKey,
    themeConfig: input.themeConfig,
    includeFontLinks: options.includeFontLinks ?? true,
    watermarked: input.watermarked,
  });

  const buffer = await renderHtmlToPdf(rendered.fullHtml, options);
  return {
    buffer,
    presetSlug: rendered.preset.slug,
    html: rendered.fullHtml,
  };
}
