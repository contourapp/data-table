'use client';

import { ActionIcon } from '@mantine/core';
import { IconGripVertical } from '@tabler/icons-react';
import type { DragEvent } from 'react';

export interface DragHandleProps {
  rowIndex: number;
  onDragStart: (e: DragEvent<HTMLButtonElement>, index: number) => void;
  onDragOver: (e: DragEvent<HTMLButtonElement>, index: number) => void;
  onDragEnd: () => void;
  onMove?: (delta: number) => void;
}

export function DragHandle({
  rowIndex,
  onDragStart,
  onDragOver,
  onDragEnd,
  onMove,
}: DragHandleProps) {
  return (
    <ActionIcon
      aria-label="Drag to reorder"
      size="xs"
      variant="subtle"
      color="gray"
      title="Drag, or Alt+Up/Down to reorder"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onDragEnd();
        if (
          event.altKey &&
          (event.key === 'ArrowUp' || event.key === 'ArrowDown')
        ) {
          event.preventDefault();
          onMove?.(event.key === 'ArrowUp' ? -1 : 1);
        }
      }}
      draggable
      style={{ cursor: 'grab' }}
      onDragStart={(e) => onDragStart(e, rowIndex)}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver(e, rowIndex);
      }}
      onDragEnd={onDragEnd}
      onClick={(e) => e.stopPropagation()}
    >
      <IconGripVertical size={16} />
    </ActionIcon>
  );
}
