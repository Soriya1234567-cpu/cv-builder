'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, Plus, Trash2 } from 'lucide-react';
import { Button, Input } from '@cv-builder/ui';
import type { ResumeSectionMeta } from '@cv-builder/resume-schema';
import { useI18n } from '@/i18n/context';

interface SectionNavProps {
  sections: ResumeSectionMeta[];
  activeSectionId: string;
  onSelect: (sectionId: string) => void;
  onReorder: (sourceId: string, targetId: string) => void;
  onMoveStep: (sectionId: string, direction: -1 | 1) => void;
  onToggleVisible: (sectionId: string) => void;
  onRename: (sectionId: string, label: string) => void;
  onDuplicateCustom: (sectionId: string) => void;
  onDeleteCustom: (sectionId: string) => void;
  onAddCustom: () => void;
}

/** Drag-and-drop and keyboard-accessible section organizer for the CV builder. */
export function SectionNav({
  sections,
  activeSectionId,
  onSelect,
  onReorder,
  onMoveStep,
  onToggleVisible,
  onRename,
  onDuplicateCustom,
  onDeleteCustom,
  onAddCustom,
}: SectionNavProps): React.JSX.Element {
  const { messages } = useI18n();
  const { builder } = messages;
  const [draggingId, setDraggingId] = React.useState<string | null>(null);

  const sorted = React.useMemo(() => [...sections].sort((a, b) => a.order - b.order), [sections]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {builder.sectionsHeading}
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={onAddCustom}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{builder.addCustomSection}</span>
        </Button>
      </div>

      <ul className="space-y-1.5" role="list">
        {sorted.map((section, idx) => {
          const isActive = section.id === activeSectionId;
          const isCustom = section.key === 'custom';
          return (
            <li
              key={section.id}
              draggable
              onDragStart={() => setDraggingId(section.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingId && draggingId !== section.id) {
                  onReorder(draggingId, section.id);
                }
                setDraggingId(null);
              }}
              onDragEnd={() => setDraggingId(null)}
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                isActive ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200 bg-white hover:bg-slate-50'
              } ${!section.visible ? 'opacity-60' : ''}`}
            >
              <span className="cursor-grab text-slate-400" aria-hidden="true">
                <GripVertical className="h-4 w-4" />
              </span>

              <button
                type="button"
                onClick={() => onSelect(section.id)}
                className="min-w-0 flex-1 text-left text-sm font-medium text-slate-800"
              >
                {isActive ? (
                  <Input
                    value={section.label}
                    aria-label={builder.renamePlaceholder}
                    placeholder={builder.renamePlaceholder}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onRename(section.id, e.target.value)}
                    className="h-7 px-2 text-xs font-medium"
                  />
                ) : (
                  <span className="block truncate">{section.label}</span>
                )}
              </button>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onMoveStep(section.id, -1)}
                  disabled={idx === 0}
                  title={builder.moveUp}
                  aria-label={`${builder.moveUp}: ${section.label}`}
                  className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveStep(section.id, 1)}
                  disabled={idx === sorted.length - 1}
                  title={builder.moveDown}
                  aria-label={`${builder.moveDown}: ${section.label}`}
                  className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleVisible(section.id)}
                  title={builder.toggleVisibility}
                  aria-label={`${builder.toggleVisibility}: ${section.label}`}
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  {section.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                {isCustom && (
                  <>
                    <button
                      type="button"
                      onClick={() => onDuplicateCustom(section.id)}
                      title={builder.duplicateSection}
                      aria-label={`${builder.duplicateSection}: ${section.label}`}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustom(section.id)}
                      title={builder.deleteSection}
                      aria-label={`${builder.deleteSection}: ${section.label}`}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
