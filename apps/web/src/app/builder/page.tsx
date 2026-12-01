'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  createEmptyResumeDocument,
  DEFAULT_RESUME_THEME_CONFIG,
  mergeResumeThemeConfig,
  validateResumeDocument,
  type ResumeDocument,
  type ResumeThemeConfig,
} from '@cv-builder/resume-schema';
import type { ResumeVersionSummary } from '@cv-builder/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@cv-builder/ui';
import { SectionEditor } from '@/components/builder/section-editors';
import { SectionNav } from '@/components/builder/section-nav';
import { ThemeCustomizer } from '@/components/builder/theme-customizer';
import { ResumePreview } from '@/components/builder/resume-preview';
import { VersionHistoryPanel } from '@/components/builder/version-history-panel';
import { useI18n } from '@/i18n/context';
import { guestDraftApi, resumesApi } from '@/lib/api-client';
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

type SaveState = 'idle' | 'saving' | 'savedLocal' | 'synced' | 'offline';
type DesktopPane = 'edit' | 'customize' | 'versions';
type MobileTab = 'edit' | 'preview' | 'customize' | 'save';

function BuilderWorkspace(): React.JSX.Element {
  const searchParams = useSearchParams();
  const resumeId = searchParams.get('id');
  const { locale, messages } = useI18n();
  const { builder } = messages;

  const [title, setTitle] = React.useState('');
  const [document, setDocument] = React.useState<ResumeDocument>(() => createEmptyResumeDocument('en'));
  const [theme, setTheme] = React.useState<ResumeThemeConfig>(DEFAULT_RESUME_THEME_CONFIG);
  const [activeSectionId, setActiveSectionId] = React.useState('sec_basics');
  const [saveState, setSaveState] = React.useState<SaveState>('idle');
  const [desktopPane, setDesktopPane] = React.useState<DesktopPane>('edit');
  const [mobileTab, setMobileTab] = React.useState<MobileTab>('edit');
  const [recoveryCandidate, setRecoveryCandidate] = React.useState<RecoverySnapshot | null>(null);
  const [versions, setVersions] = React.useState<ResumeVersionSummary[]>([]);
  const [versionsBusy, setVersionsBusy] = React.useState(false);

  const hydratedRef = React.useRef(false);
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const recoveryKey = getRecoveryKey(resumeId);

  React.useEffect(() => {
    let cancelled = false;
    hydratedRef.current = false;

    async function hydrate(): Promise<void> {
      const localSnap = await readRecoverySnapshot(recoveryKey);
      let serverUpdatedAt = '';
      let loadedFromServer = false;

      if (resumeId) {
        try {
          const [res, ver] = await Promise.all([
            resumesApi.getById(resumeId),
            resumesApi.listVersions(resumeId),
          ]);
          if (cancelled) return;
          setTitle(res.resume.title);
          setDocument(res.resume.document);
          setTheme(mergeResumeThemeConfig(res.resume.themeConfig ?? {}));
          setVersions(ver.versions);
          setActiveSectionId(res.resume.document.sections[0]?.id ?? 'sec_basics');
          serverUpdatedAt = res.resume.updatedAt;
          loadedFromServer = true;
          setSaveState('synced');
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
      if (localSnap) {
        if (!loadedFromServer) {
          setTitle(localSnap.title);
          setDocument(localSnap.document);
          setTheme(mergeResumeThemeConfig(localSnap.themeConfig));
          setActiveSectionId(localSnap.document.sections[0]?.id ?? 'sec_basics');
          setSaveState('savedLocal');
        } else if (localSnap.pendingSync && localSnap.updatedAt > serverUpdatedAt) {
          setRecoveryCandidate(localSnap);
        }
      } else if (!loadedFromServer) {
        setDocument(createEmptyResumeDocument(locale));
        setTheme(DEFAULT_RESUME_THEME_CONFIG);
      }

      hydratedRef.current = true;
    }

    hydrate();
    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [resumeId, recoveryKey, locale]);

  const syncToServer = React.useCallback(
    async (nextTitle: string, nextDoc: ResumeDocument, nextTheme: ResumeThemeConfig) => {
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
    [resumeId, recoveryKey, locale],
  );

  function scheduleAutosave(
    nextTitle: string,
    nextDoc: ResumeDocument,
    nextTheme: ResumeThemeConfig,
  ): void {
    if (!hydratedRef.current) return;
    const now = new Date().toISOString();
    setSaveState('savedLocal');
    void writeRecoverySnapshot({
      key: recoveryKey,
      resumeId,
      title: nextTitle,
      document: nextDoc,
      themeConfig: nextTheme,
      updatedAt: now,
      pendingSync: true,
    });

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void syncToServer(nextTitle, nextDoc, nextTheme);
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

  function handleRestoreRecovery(): void {
    if (!recoveryCandidate) return;
    setTitle(recoveryCandidate.title);
    setDocument(recoveryCandidate.document);
    setTheme(mergeResumeThemeConfig(recoveryCandidate.themeConfig));
    setRecoveryCandidate(null);
    void syncToServer(recoveryCandidate.title, recoveryCandidate.document, recoveryCandidate.themeConfig);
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

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {!resumeId && (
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
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{builder.title}</h1>
            <Badge variant={resumeId ? 'default' : 'secondary'}>
              {resumeId ? builder.cloudBadge : builder.badge}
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

      <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden">
        {(['edit', 'preview', 'customize', 'save'] as const).map((tab) => (
          <Button
            key={tab}
            type="button"
            size="sm"
            variant={mobileTab === tab ? 'default' : 'ghost'}
            onClick={() => setMobileTab(tab)}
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
          {(mobileTab === 'edit' || (mobileTab === 'save' && !resumeId)) && desktopPane === 'edit' && (
            <>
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
            </>
          )}

          {(mobileTab === 'customize' || desktopPane === 'customize') && (
            <Card>
              <CardContent className="pt-6">
                <ThemeCustomizer theme={theme} onChange={updateTheme} />
              </CardContent>
            </Card>
          )}

          {((mobileTab === 'save' && resumeId) || desktopPane === 'versions') && resumeId && (
            <VersionHistoryPanel
              versions={versions}
              busy={versionsBusy}
              onSaveSnapshot={handleSaveSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
            />
          )}

          {mobileTab === 'save' && !resumeId && (
            <Card>
              <CardContent className="space-y-3 pt-6">
                <p className="text-sm text-slate-700">{builder.guestBanner}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={() => void syncToServer(title, document, theme)}>
                    {builder.saveNow}
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/register">{builder.guestCta}</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div
          className={`lg:col-span-6 ${mobileTab === 'preview' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="sticky top-20 space-y-2">
            <h2 className="text-sm font-semibold text-slate-700">{builder.previewHeading}</h2>
            <ResumePreview document={document} theme={theme} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Full Sprint 3–5 Resume Builder supporting guest drafts and authenticated cloud resumes. */
export default function BuilderPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <BuilderWorkspace />
    </React.Suspense>
  );
}
