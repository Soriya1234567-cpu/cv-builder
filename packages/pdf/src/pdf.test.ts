import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyResumeDocument } from '@cv-builder/resume-schema';
import { renderResumeToPdf } from './pdf.js';

describe('pdf renderer', () => {
  it('renders Khmer/English resume HTML and invokes Playwright A4 print PDF options', async () => {
    const calls = {
      content: '',
      media: '' as string | undefined,
      pdfOptions: null as Record<string, unknown> | null,
      closed: false,
    };

    const fakeBrowser = {
      newPage: async () => ({
        setDefaultTimeout: () => undefined,
        setContent: async (html: string) => {
          calls.content = html;
        },
        evaluate: async () => undefined,
        emulateMedia: async (opts: { media?: string }) => {
          calls.media = opts.media;
        },
        pdf: async (opts: Record<string, unknown>) => {
          calls.pdfOptions = opts;
          return Uint8Array.from(Buffer.from('%PDF-1.4\nMock A4 PDF'));
        },
      }),
      close: async () => {
        calls.closed = true;
      },
    };

    const doc = createEmptyResumeDocument('km');
    doc.basics.name = 'សុខា តារា';
    doc.basics.title = 'Software Engineer';

    const result = await renderResumeToPdf(
      { document: doc, templateKey: 'phnom-penh-modern' },
      { fontWaitMs: 10, launchBrowser: async () => fakeBrowser as never },
    );

    assert.equal(result.presetSlug, 'phnom-penh-modern');
    assert.ok(result.buffer.toString('utf8').startsWith('%PDF-1.4'));
    assert.ok(calls.content.includes('សុខា តារា'));
    assert.ok(calls.content.includes('size: A4'));
    assert.equal(calls.media, 'print');
    assert.equal(calls.pdfOptions?.format, 'A4');
    assert.equal(calls.pdfOptions?.preferCSSPageSize, true);
    assert.equal(calls.pdfOptions?.printBackground, true);
    assert.equal(calls.closed, true);
  });
});
