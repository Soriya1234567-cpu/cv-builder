'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';

interface RepeatableItemCardProps {
  title: string;
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  children: React.ReactNode;
}

/** Shared card wrapper with reorder, duplicate, and delete controls for array section items. */
export function RepeatableItemCard({
  title,
  index,
  total,
  onMove,
  onDuplicate,
  onDelete,
  children,
}: RepeatableItemCardProps): React.JSX.Element {
  const { messages } = useI18n();
  const { itemActions } = messages.builder;

  return (
    <Card className="border-slate-200">
      <CardHeader className="flex flex-row items-center justify-between gap-2 py-3">
        <CardTitle className="truncate text-sm font-semibold">{title}</CardTitle>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={itemActions.moveUp}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label={itemActions.moveDown}
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDuplicate}
            aria-label={itemActions.duplicate}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDelete}
            aria-label={itemActions.delete}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">{children}</CardContent>
    </Card>
  );
}
