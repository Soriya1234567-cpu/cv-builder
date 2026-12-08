'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Download, LayoutTemplate, Lock, Printer, QrCode } from 'lucide-react';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
  validateResumeDocument,
  type ResumeDocument,
  type ResumeThemeConfig,
} from '@cv-builder/resume-schema';
import { getTemplatePreset, renderResumeHtml, resolveTemplateTheme } from '@cv-builder/template-engine';
import type {
  BillingEntitlementsResponse,
  KhqrCheckoutResponse,
  PdfExportJobResponse,
  ResumeVersionSummary,
  TemplateCatalogItem,
} from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@cv-builder/ui';
import { KhqrCheckoutModal } from '@/components/billing/khqr-checkout-modal';
import { SectionEditor } from '@/components/builder/section-editors';
import { SectionNav } from '@/components/builder/section-nav';
import { ThemeCustomizer } from '@/components/builder/theme-customizer';
import { ResumePreview } from '@/components/builder/resume-preview';
import { VersionHistoryPanel } from '@/components/builder/version-history-panel';
import { TemplateGallery } from '@/components/templates/template-gallery';
import { useI18n } from '@/i18n/context';
import {
  ApiClientError,
  authApi,
  exportsApi,
  guestDraftApi,
  paymentsApi,
  resumesApi,
  templatesApi,
} from '@/lib/api-client';
import { getOrCreateGuestToken } from '@/lib/guest-draft';
import {
  getRecoveryKey,
  readRecoverySnapshot,
  writeRecoverySnapshot,
  type RecoverySnapshot,
} from '@/lib/recovery-storage';
import {
  addCustomSection,
  duplicateCustomSection,
  moveArrayItem,
  reorderDocumentSections,
} from '@/lib/resume-helpers';
import { findTemplateItem, LOCAL_TEMPLATE_CATALOG } from '@/lib/templates-catalog';

type SaveState = 'idle' | 'saving' | 'savedLocal' | 'synced' | 'offline';
type DesktopPane = 'edit' | 'templates' | 'customize' | 'versions';
type MobileTab = 'edit' | 'preview' | 'templates' | 'customize' | 'save';

function BuilderWorkspace(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryResumeId = searchParams.get('id');
  const queryTemplateSlug = searchParams.get('template');
  const { locale, messages } = useI18n();
  const { builder } = messages;

  const [resumeId, setResumeId] = React.useState<string | null>(queryResumeId);
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [templateId, setTemplateId] = React.useState<string | null>(null);
  const [templateSlug, setTemplateSlug] = React.useState<string>('corporate-navy');
  const [resumeUnlocked, setResumeUnlocked] = React.useState(false);
  const [catalog, setCatalog] = React.useState<TemplateCatalogItem[]>(LOCAL_TEMPLATE_CATALOG);
  const [document, setDocument] = React.useState<ResumeDocument>(() => createEmptyResumeDocument('en'));
  const [theme, setTheme] = React.useState<ResumeThemeConfig>(DEFAULT_RESUME_THEME_CONFIG);
  const [activeSectionId, setActiveSectionId] = React.useState('sec_basics');
  const [saveState, setSaveState] = React.useState<SaveState>('idle');
  const [desktopPane, setDesktopPane] = React.useState<DesktopPane>('edit');
  const [mobileTab, setMobileTab] = React.useState<MobileTab>('edit');
  const [recoveryCandidate, setRecoveryCandidate] = React.useState<RecoverySnapshot | null>(null);
  const [versions, setVersions] = React.useState<ResumeVersionSummary[]>([]);
  const [versionsBusy, setVersionsBusy] = React.useState(false);
  const [exportJob, setExportJob] = React.useState<PdfExportJobResponse | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const [entitlements, setEntitlements] = React.useState<BillingEntitlementsResponse | null>(null);
  const [khqrCheckout, setKhqrCheckout] = React.useState<KhqrCheckoutResponse | null>(null);

  const hydratedRef = React.useRef(false);
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewIframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const recoveryKey = getRecoveryKey(queryResumeId);

  React.useEffect(() => {
    setResumeId(queryResumeId);
  }, [queryResumeId]);

  React.useEffect(() => {
    let cancelled = false;
    hydratedRef.current = false;

    async function hydrate(): Promise<void> {
      setResumeUnlocked(false);
      let availableTemplates = LOCAL_TEMPLATE_CATALOG;
      try {
        const tplRes = await templatesApi.list();
        if (!cancelled && tplRes.templates.length > 0) {
          availableTemplates = tplRes.templates;
          setCatalog(tplRes.templates);
        }
      } catch {
        // Keep local 32-preset catalog when API is offline.
      }

      const signedIn = await authApi
        .me()
        .then(() => true)
        .catch(() => false);
      if (cancelled) return;
      setIsAuthenticated(signedIn);

      if (signedIn) {
        paymentsApi
          .getEntitlements()
          .then((ent) => {
            if (!cancelled) setEntitlements(ent);
          })
          .catch(() => {
            if (!cancelled) setEntitlements(null);
          });
      } else {
        setEntitlements(null);
      }

      const localSnap = await readRecoverySnapshot(recoveryKey);
      let serverUpdatedAt = '';
      let loadedFromServer = false;
      let resolvedSlug = queryTemplateSlug ?? 'corporate-navy';
      let resolvedTemplateId: string | null = null;
      let targetResumeId = queryResumeId;

      if (signedIn && !targetResumeId && !queryTemplateSlug) {
        try {
          const listRes = await resumesApi.list();
          if (cancelled) return;
          if (listRes.resumes.length > 0) {
            targetResumeId = listRes.resumes[0].id;
            setResumeId(targetResumeId);
          }
        } catch {
          // Fall back to local/guest draft if listing fails.
        }
      }

      if (targetResumeId) {
        try {
          const [res, ver] = await Promise.all([
            resumesApi.getById(targetResumeId),
            resumesApi.listVersions(targetResumeId),
          ]);
          if (cancelled) return;
          setTitle(res.resume.title);
          setDocument(res.resume.document);
          setTheme(mergeResumeThemeConfig(res.resume.themeConfig ?? {}));
          setVersions(ver.versions);
          setActiveSectionId(res.resume.document.sections[0]?.id ?? 'sec_basics');
          serverUpdatedAt = res.resume.updatedAt;
          loadedFromServer = true;
          setResumeUnlocked(Boolean(res.resume.unlockedAt || res.resume.unlockedBySubscriptionId));
          setSaveState('synced');

          if (res.resume.templateId) {
            const matched = findTemplateItem(availableTemplates, res.resume.templateId);
            resolvedTemplateId = res.resume.templateId;
            if (matched) resolvedSlug = matched.engineKey || matched.slug;
          }
        } catch {
          loadedFromServer = false;
        }
      } else {
        const guestToken = getOrCreateGuestToken();
        if (guestToken) {
          try {
            const guestRes = await guestDraftApi.get(guestToken);
            if (cancelled) return;
            if (guestRes.document) {
              setTitle(guestRes.title);
              setDocument(guestRes.document);
              setActiveSectionId(guestRes.document.sections[0]?.id ?? 'sec_basics');
              serverUpdatedAt = guestRes.updatedAt;
              loadedFromServer = true;
              setSaveState('synced');
            }
          } catch {
            loadedFromServer = false;
          }
        }
      }

      if (cancelled) return;

      if (queryTemplateSlug) {
        const requested = findTemplateItem(availableTemplates, queryTemplateSlug);
        resolvedSlug = requested?.engineKey ?? requested?.slug ?? queryTemplateSlug;
        resolvedTemplateId =
          requested && requested.id !== requested.slug ? requested.id : resolvedTemplateId;
        if (!loadedFromServer) {
          setTheme(resolveTemplateTheme(getTemplatePreset(resolvedSlug)));
        }
      } else if (localSnap?.templateSlug && !resolvedTemplateId) {
        resolvedSlug = localSnap.templateSlug;
        resolvedTemplateId = localSnap.templateId ?? null;
      }

      setTemplateSlug(resolvedSlug);
      setTemplateId(resolvedTemplateId);

      if (localSnap) {
        if (!loadedFromServer) {
          setTitle(localSnap.title);
          setDocument(localSnap.document);
          setTheme(
            queryTemplateSlug
              ? resolveTemplateTheme(getTemplatePreset(resolvedSlug))
              : mergeResumeThemeConfig(localSnap.themeConfig),
          );
          setActiveSectionId(localSnap.document.sections[0]?.id ?? 'sec_basics');
          setSaveState('savedLocal');
        } else if (localSnap.pendingSync && localSnap.updatedAt > serverUpdatedAt) {
          setRecoveryCandidate(localSnap);
        }
      } else if (!loadedFromServer) {
        setDocument(createEmptyResumeDocument(locale));
        setTheme(resolveTemplateTheme(getTemplatePreset(resolvedSlug)));
      }

      hydratedRef.current = true;
    }

    void hydrate();
    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [queryResumeId, queryTemplateSlug, recoveryKey, locale]);

  const syncToServer = React.useCallback(
    async (
      nextTitle: string,
      nextDoc: ResumeDocument,
      nextTheme: ResumeThemeConfig,
      nextTemplateId: string | null = templateId,
      nextTemplateSlug: string = templateSlug,
    ) => {
      setSaveState('saving');
      const now = new Date().toISOString();
      try {
        if (resumeId) {
          await resumesApi.autosave(resumeId, {
            title: nextTitle.trim() || nextDoc.basics.name || 'Untitled Resume',
            locale,
            document: nextDoc,
            themeConfig: nextTheme,
          });
        } else {
          const validation = validateResumeDocument(nextDoc);
          if (!validation.valid) {
            setSaveState('savedLocal');
            return;
          }
          const guestToken = getOrCreateGuestToken();
          await guestDraftApi.save({
            guestToken,
            title: nextTitle.trim() || nextDoc.basics.name || 'Untitled Resume',
            locale,
            document: nextDoc as unknown as Record<string, unknown>,
          });
        }
        await writeRecoverySnapshot({
          key: recoveryKey,
          resumeId,
          title: nextTitle,
          templateId: nextTemplateId,
          templateSlug: nextTemplateSlug,
          document: nextDoc,
          themeConfig: nextTheme,
          updatedAt: now,
          pendingSync: false,
        });
        setSaveState('synced');
      } catch {
        setSaveState('offline');
      }
    },
    [resumeId, recoveryKey, locale, templateId, templateSlug],
  );

  function scheduleAutosave(
    nextTitle: string,
    nextDoc: ResumeDocument,
    nextTheme: ResumeThemeConfig,
    nextTemplateId: string | null = templateId,
    nextTemplateSlug: string = templateSlug,
  ): void {
    if (!hydratedRef.current) return;
    const now = new Date().toISOString();
    setSaveState('savedLocal');
    void writeRecoverySnapshot({
      key: recoveryKey,
      resumeId,
      title: nextTitle,
      templateId: nextTemplateId,
      templateSlug: nextTemplateSlug,
      document: nextDoc,
      themeConfig: nextTheme,
      updatedAt: now,
      pendingSync: true,
    });

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void syncToServer(nextTitle, nextDoc, nextTheme, nextTemplateId, nextTemplateSlug);
    }, 700);
  }

  function updateDocument(nextDoc: ResumeDocument): void {
    const normalizedDoc: ResumeDocument = { ...nextDoc, locale };
    setDocument(normalizedDoc);
    scheduleAutosave(title, normalizedDoc, theme);
  }

  function updateTheme(nextTheme: ResumeThemeConfig): void {
    setTheme(nextTheme);
    scheduleAutosave(title, document, nextTheme);
  }

  function updateTitle(nextTitle: string): void {
    setTitle(nextTitle);
    scheduleAutosave(nextTitle, document, theme);
  }

  async function handleSelectTemplate(item: TemplateCatalogItem): Promise<void> {
    const nextSlug = item.engineKey || item.slug;
    const nextDbId = item.id !== item.slug ? item.id : null;
    const nextTheme = resolveTemplateTheme(getTemplatePreset(nextSlug));

    setTemplateSlug(nextSlug);
    setTemplateId(nextDbId);
    setTheme(nextTheme);
    setExportJob(null);

    scheduleAutosave(title, document, nextTheme, nextDbId, nextSlug);
    if (resumeId && nextDbId) {
      try {
        await resumesApi.update(resumeId, { templateId: nextDbId, themeConfig: nextTheme });
      } catch {
        // Autosave snapshot preserves local selection even if update fails.
      }
    }
  }

  async function ensureCloudResume(): Promise<string | null> {
    if (resumeId) return resumeId;
    if (!isAuthenticated) return null;

    const created = await resumesApi.create({
      title: title.trim() || document.basics.name || 'Untitled Resume',
      locale,
      templateId: templateId ?? undefined,
      document,
      themeConfig: theme,
    });
    const nextId = created.resume.id;
    setResumeId(nextId);
    const params = new URLSearchParams(searchParams.toString());
    params.set('id', nextId);
    router.replace(`/builder?${params.toString()}`);
    return nextId;
  }

  async function triggerPdfDownload(downloadId: string): Promise<void> {
    const { blob, filename } = await exportsApi.downloadFileBlob(downloadId);
    const objectUrl = URL.createObjectURL(blob);
    try {
      const link = window.document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
    } finally {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }
  }

  async function handleStartUnlockCheckout(mode: 'single' | 'bundle' = 'single'): Promise<void> {
    if (!isAuthenticated && !resumeId) {
      setExportError(messages.billing.signInRequired);
      return;
    }
    setExportError(null);
    try {
      if (mode === 'bundle') {
        const created = await paymentsApi.createCheckout({
          purpose: 'SUBSCRIPTION',
          provider: 'KHQR',
          planCode: 'pro-monthly',
        });
        setKhqrCheckout(created);
        return;
      }

      const targetResumeId = await ensureCloudResume().catch(() => null);
      if (!targetResumeId) {
        setExportError(messages.billing.signInRequired);
        return;
      }
      const created = await paymentsApi.createCheckout({
        purpose: 'EXPORT_PURCHASE',
        provider: 'KHQR',
        resumeId: targetResumeId,
      });
      setKhqrCheckout(created);
    } catch (err) {
      setExportError(err instanceof ApiClientError ? err.message : builder.exportFailed);
    }
  }

  async function handleExportPdf(): Promise<void> {
    setExporting(true);
    setExportError(null);
    try {
      const targetResumeId = await ensureCloudResume();
      if (!targetResumeId) {
        setExportError(builder.exportRequiresAccount);
        return;
      }

      await resumesApi.autosave(targetResumeId, {
        title: title.trim() || document.basics.name || 'Untitled Resume',
        locale,
        document,
        themeConfig: theme,
      });

      let job = await exportsApi.createPdfExport(targetResumeId, {
        templateId: templateId ?? undefined,
        templateSlug,
      });
      setExportJob(job);

      for (let attempt = 0; attempt < 45; attempt += 1) {
        if (job.status === 'COMPLETED' || job.status === 'FAILED') break;
        await new Promise((resolve) => setTimeout(resolve, 800));
        job = await exportsApi.getExportStatus(job.downloadId);
        setExportJob(job);
      }

      if (job.status === 'COMPLETED') {
        await triggerPdfDownload(job.downloadId);
      } else {
        setExportError(job.errorMessage ?? builder.exportFailed);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 402) {
        setExportError(builder.paymentRequiredNotice);
        await handleStartUnlockCheckout();
      } else {
        setExportError(err instanceof ApiClientError ? err.message : builder.exportFailed);
      }
    } finally {
      setExporting(false);
    }
  }

  function handleBrowserPrint(): void {
    const rendered = renderResumeHtml({
      document,
      templateKey: templateSlug,
      themeConfig: theme,
      includeFontLinks: true,
      watermarked: !isResumeCleanUnlocked,
    });

    const popup = window.open('', '_blank', 'width=900,height=1100');
    if (popup) {
      popup.document.open();
      popup.document.write(rendered.fullHtml);
      popup.document.close();
      popup.focus();
      setTimeout(() => {
        popup.print();
      }, 300);
      return;
    }

    const iframe = window.document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.srcdoc = rendered.fullHtml;
    iframe.onload = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        iframe.remove();
      }, 1500);
    };
    window.document.body.appendChild(iframe);
  }

  function handleRestoreRecovery(): void {
    if (!recoveryCandidate) return;
    setTitle(recoveryCandidate.title);
    setDocument(recoveryCandidate.document);
    setTheme(mergeResumeThemeConfig(recoveryCandidate.themeConfig));
    if (recoveryCandidate.templateSlug) setTemplateSlug(recoveryCandidate.templateSlug);
    if (recoveryCandidate.templateId !== undefined) setTemplateId(recoveryCandidate.templateId ?? null);
    setRecoveryCandidate(null);
    void syncToServer(
      recoveryCandidate.title,
      recoveryCandidate.document,
      recoveryCandidate.themeConfig,
      recoveryCandidate.templateId ?? null,
      recoveryCandidate.templateSlug ?? templateSlug,
    );
  }

  async function handleSaveSnapshot(label?: string): Promise<void> {
    if (!resumeId) return;
    setVersionsBusy(true);
    try {
      await syncToServer(title, document, theme);
      await resumesApi.saveVersion(resumeId, label);
      const list = await resumesApi.listVersions(resumeId);
      setVersions(list.versions);
    } finally {
      setVersionsBusy(false);
    }
  }

  async function handleRestoreSnapshot(versionId: string): Promise<void> {
    if (!resumeId) return;
    setVersionsBusy(true);
    try {
      const res = await resumesApi.restoreVersion(resumeId, versionId);
      setTitle(res.resume.title);
      setDocument(res.resume.document);
      setTheme(mergeResumeThemeConfig(res.resume.themeConfig ?? {}));
      const list = await resumesApi.listVersions(resumeId);
      setVersions(list.versions);
      setSaveState('synced');
    } finally {
      setVersionsBusy(false);
    }
  }

  const activeSection =
    document.sections.find((s) => s.id === activeSectionId) ?? document.sections[0];

  const sortedSections = React.useMemo(
    () => [...document.sections].sort((a, b) => a.order - b.order),
    [document.sections],
  );

  const activeTemplateItem = findTemplateItem(catalog, templateSlug) ?? findTemplateItem(catalog, templateId);
  const activeTemplateName = activeTemplateItem
    ? locale === 'km' && activeTemplateItem.nameKm
      ? activeTemplateItem.nameKm
      : activeTemplateItem.nameEn
    : templateSlug;
  const quotaRemaining = entitlements?.cvQuota?.remaining ?? 0;
  const isResumeCleanUnlocked =
    resumeUnlocked ||
    Boolean(resumeId && entitlements?.unlockedResumeIds?.includes(resumeId)) ||
    Boolean(entitlements?.hasActiveSubscription && quotaRemaining > 0);

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {!resumeId && !isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="space-y-0.5">
            <Badge>{builder.badge}</Badge>
            <p className="text-sm text-emerald-950">{builder.guestBanner}</p>
          </div>
          <Button size="sm" asChild>
            <Link href="/register">{builder.guestCta}</Link>
          </Button>
        </div>
      )}

      {recoveryCandidate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-sm font-medium text-amber-900">{builder.recoveryBanner}</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={handleRestoreRecovery}>
              {builder.recoveryRestore}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRecoveryCandidate(null)}
            >
              {builder.recoveryDismiss}
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-[240px] flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{builder.title}</h1>
            <Badge variant={resumeId || isAuthenticated ? 'default' : 'secondary'}>
              {resumeId || isAuthenticated ? builder.cloudBadge : builder.badge}
            </Badge>
            <Badge
              variant={isResumeCleanUnlocked ? 'default' : 'warning'}
              className={
                isResumeCleanUnlocked
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-100 text-amber-900'
              }
            >
              {isResumeCleanUnlocked ? (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {builder.unlockedBadge}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {builder.watermarkedBadge}
                </span>
              )}
            </Badge>
            <Badge variant="outline">
              {builder.templateLabel}: {activeTemplateName}
            </Badge>
            <span className="text-xs font-medium text-slate-600">{builder.saveStates[saveState]}</span>
          </div>
          <div className="max-w-md">
            <Label htmlFor="resume-title" className="sr-only">
              {builder.resumeTitleLabel}
            </Label>
            <Input
              id="resume-title"
              placeholder={builder.resumeTitlePlaceholder}
              value={title}
              onChange={(e) => updateTitle(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void syncToServer(title, document, theme)}
          >
            {builder.saveNow}
          </Button>

          {resumeId || isAuthenticated ? (
            <>
              <Button
                type="button"
                size="sm"
                variant={isResumeCleanUnlocked ? 'default' : 'outline'}
                disabled={exporting}
                onClick={() => void handleExportPdf()}
                className={isResumeCleanUnlocked ? 'rounded-xl bg-emerald-600 text-white hover:bg-emerald-700' : 'rounded-xl'}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>
                  {exporting
                    ? builder.exportingPdf
                    : isResumeCleanUnlocked
                      ? builder.exportPdfButton
                      : builder.exportWatermarkedButton}
                </span>
              </Button>
              {!isResumeCleanUnlocked && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleStartUnlockCheckout('single')}
                  className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>{builder.unlockWithKhqr}</span>
                </Button>
              )}
            </>
          ) : (
            <Button type="button" size="sm" variant="outline" onClick={handleBrowserPrint} className="rounded-xl">
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>{builder.printFallback}</span>
            </Button>
          )}

          {exportJob?.status === 'COMPLETED' && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void triggerPdfDownload(exportJob.downloadId)}
            >
              {builder.downloadPdfReady}
            </Button>
          )}

          <div className="hidden gap-1 lg:flex">
            <Button
              type="button"
              size="sm"
              variant={desktopPane === 'edit' ? 'default' : 'outline'}
              onClick={() => setDesktopPane('edit')}
            >
              {builder.tabs.edit}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={desktopPane === 'templates' ? 'default' : 'outline'}
              onClick={() => setDesktopPane('templates')}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{builder.tabs.templates}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={desktopPane === 'customize' ? 'default' : 'outline'}
              onClick={() => setDesktopPane('customize')}
            >
              {builder.tabs.customize}
            </Button>
            {resumeId && (
              <Button
                type="button"
                size="sm"
                variant={desktopPane === 'versions' ? 'default' : 'outline'}
                onClick={() => setDesktopPane('versions')}
              >
                {builder.versionsButton}
              </Button>
            )}
          </div>
        </div>
      </div>

      {exportError && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
          {exportError}
        </p>
      )}

      <div className="grid grid-cols-5 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden">
        {(['edit', 'preview', 'templates', 'customize', 'save'] as const).map((tab) => (
          <Button
            key={tab}
            type="button"
            size="sm"
            variant={mobileTab === tab ? 'default' : 'ghost'}
            onClick={() => setMobileTab(tab)}
            className="px-1 text-xs"
          >
            {builder.tabs[tab]}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div
          className={`space-y-5 lg:col-span-6 ${
            mobileTab === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div
            className={`space-y-5 ${mobileTab === 'edit' ? 'block' : 'hidden'} ${
              desktopPane === 'edit' ? 'lg:block' : 'lg:hidden'
            }`}
          >
            <Card>
              <CardContent className="pt-5">
                <SectionNav
                  sections={document.sections}
                  activeSectionId={activeSection?.id ?? ''}
                  onSelect={setActiveSectionId}
                  onReorder={(sourceId, targetId) =>
                    updateDocument({
                      ...document,
                      sections: reorderDocumentSections(document.sections, sourceId, targetId),
                    })
                  }
                  onMoveStep={(sectionId, direction) => {
                    const idx = sortedSections.findIndex((s) => s.id === sectionId);
                    const moved = moveArrayItem(sortedSections, idx, idx + direction).map((s, i) => ({
                      ...s,
                      order: i,
                    }));
                    updateDocument({ ...document, sections: moved });
                  }}
                  onToggleVisible={(sectionId) =>
                    updateDocument({
                      ...document,
                      sections: document.sections.map((s) =>
                        s.id === sectionId ? { ...s, visible: !s.visible } : s,
                      ),
                    })
                  }
                  onRename={(sectionId, label) =>
                    updateDocument({
                      ...document,
                      sections: document.sections.map((s) =>
                        s.id === sectionId ? { ...s, label } : s,
                      ),
                    })
                  }
                  onDuplicateCustom={(sectionId) => {
                    const res = duplicateCustomSection(document, sectionId);
                    updateDocument(res.document);
                    if (res.newSectionId) setActiveSectionId(res.newSectionId);
                  }}
                  onDeleteCustom={(sectionId) => {
                    const remaining = document.sections
                      .filter((s) => s.id !== sectionId)
                      .map((s, idx) => ({ ...s, order: idx }));
                    updateDocument({ ...document, sections: remaining });
                    if (activeSectionId === sectionId && remaining[0]) {
                      setActiveSectionId(remaining[0].id);
                    }
                  }}
                  onAddCustom={() => {
                    const res = addCustomSection(document, locale);
                    updateDocument(res.document);
                    setActiveSectionId(res.sectionId);
                  }}
                />
              </CardContent>
            </Card>

            {activeSection && (
              <Card>
                <CardHeader>
                  <CardTitle>{activeSection.label}</CardTitle>
                </CardHeader>
                <CardContent>
                  <SectionEditor
                    document={document}
                    section={activeSection}
                    onChange={updateDocument}
                  />
                </CardContent>
              </Card>
            )}
          </div>

          <div
            className={`${mobileTab === 'templates' ? 'block' : 'hidden'} ${
              desktopPane === 'templates' ? 'lg:block' : 'lg:hidden'
            }`}
          >
            <TemplateGallery
              compact
              selectedSlug={templateSlug}
              hasActiveSubscription={entitlements?.hasActiveSubscription ?? false}
              unlockedSlugs={entitlements?.unlockedTemplateSlugs ?? []}
              onSelect={(item) => void handleSelectTemplate(item)}
            />
          </div>

          <div
            className={`${mobileTab === 'customize' ? 'block' : 'hidden'} ${
              desktopPane === 'customize' ? 'lg:block' : 'lg:hidden'
            }`}
          >
            <Card>
              <CardContent className="pt-6">
                <ThemeCustomizer theme={theme} templateKey={templateSlug} onChange={updateTheme} />
              </CardContent>
            </Card>
          </div>

          {resumeId && (
            <div
              className={`${mobileTab === 'save' ? 'block' : 'hidden'} ${
                desktopPane === 'versions' ? 'lg:block' : 'lg:hidden'
              }`}
            >
              <VersionHistoryPanel
                versions={versions}
                busy={versionsBusy}
                onSaveSnapshot={handleSaveSnapshot}
                onRestoreSnapshot={handleRestoreSnapshot}
              />
            </div>
          )}

          {!resumeId && !isAuthenticated && (
            <div className={`${mobileTab === 'save' ? 'block' : 'hidden'} lg:hidden`}>
              <Card>
                <CardContent className="space-y-3 pt-6">
                  <p className="text-sm text-slate-700">{builder.guestBanner}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => void syncToServer(title, document, theme)}>
                      {builder.saveNow}
                    </Button>
                    <Button type="button" variant="outline" onClick={handleBrowserPrint}>
                      {builder.printFallback}
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href="/register">{builder.guestCta}</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        <div
          className={`lg:col-span-6 ${mobileTab === 'preview' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="sticky top-20 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-700">{builder.previewHeading}</h2>
              {entitlements?.cvQuota && (
                <span className="text-xs font-medium text-emerald-700">
                  {entitlements.cvQuota.remaining} / {entitlements.cvQuota.limit} {messages.billing.quotaRemaining}
                </span>
              )}
            </div>
            {!isResumeCleanUnlocked && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 shadow-xs">
                <p className="min-w-0 flex-1 leading-relaxed">{builder.watermarkNotice}</p>
                {isAuthenticated || resumeId ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleStartUnlockCheckout('single')}
                      className="h-8 rounded-lg bg-rose-600 px-3 text-xs text-white hover:bg-rose-700"
                    >
                      {builder.unlockSingleCv}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleStartUnlockCheckout('bundle')}
                      className="h-8 rounded-lg border-emerald-600 bg-white px-3 text-xs text-emerald-800 hover:bg-emerald-50"
                    >
                      {builder.unlockBundleCta}
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" asChild className="h-8 rounded-lg bg-emerald-600 px-3 text-xs text-white">
                    <Link href="/login">{messages.nav.login}</Link>
                  </Button>
                )}
              </div>
            )}
            <ResumePreview
              document={document}
              theme={theme}
              templateKey={templateSlug}
              watermarked={!isResumeCleanUnlocked}
              iframeRef={previewIframeRef}
            />
          </div>
        </div>
      </div>

      <KhqrCheckoutModal
        checkout={khqrCheckout}
        onClose={() => setKhqrCheckout(null)}
        onPaid={() => {
          setExportError(null);
          void paymentsApi
            .getEntitlements()
            .then((ent) => setEntitlements(ent))
            .catch(() => undefined);
          if (resumeId) {
            void resumesApi
              .getById(resumeId)
              .then((res) =>
                setResumeUnlocked(
                  Boolean(res.resume.unlockedAt || res.resume.unlockedBySubscriptionId),
                ),
              )
              .catch(() => undefined);
          }
        }}
      />
    </div>
  );
}

/** Full Sprint 6–8 Resume Builder with template switching, live A4 preview, and PDF export. */
export default function BuilderPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <BuilderWorkspace />
    </React.Suspense>
  );
}
