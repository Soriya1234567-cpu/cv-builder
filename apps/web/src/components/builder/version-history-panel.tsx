'use client';

import * as React from 'react';
import { History, RotateCcw } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@cv-builder/ui';
import type { ResumeVersionSummary } from '@cv-builder/types';
import { useI18n } from '@/i18n/context';

interface VersionHistoryPanelProps {
  versions: ResumeVersionSummary[];
  busy: boolean;
  onSaveSnapshot: (label?: string) => Promise<void>;
  onRestoreSnapshot: (versionId: string) => Promise<void>;
}

/** Snapshot creation and restore panel for authenticated resumes. */
export function VersionHistoryPanel({
  versions,
  busy,
  onSaveSnapshot,
  onRestoreSnapshot,
}: VersionHistoryPanelProps): React.JSX.Element {
  const { messages } = useI18n();
  const { builder } = messages;
  const [label, setLabel] = React.useState('');

  async function handleSave(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await onSaveSnapshot(label.trim() || undefined);
    setLabel('');
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>{builder.versionsTitle}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSave} className="flex gap-2">
          <Input
            value={label}
            placeholder={builder.versionLabelPlaceholder}
            onChange={(e) => setLabel(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={busy}>
            {builder.saveSnapshot}
          </Button>
        </form>

        {versions.length === 0 ? (
          <p className="text-sm text-slate-500">{builder.noVersions}</p>
        ) : (
          <ul className="space-y-2">
            {versions.map((v) => (
              <li
                key={v.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">
                    v{v.versionNumber}
                    {v.label ? ` — ${v.label}` : ''}
                  </p>
                  <p className="text-xs text-slate-500">{new Date(v.createdAt).toLocaleString()}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => onRestoreSnapshot(v.id)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{builder.restoreSnapshot}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
