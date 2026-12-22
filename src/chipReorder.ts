'use client';

import {
  useState,
  useId,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

/** What one chip needs to know to be dragged among its siblings. */
export interface ChipReorder {
  index: number;
  total: number;
  isDragging: boolean;
  /** Which side of this chip the dragged one would land on, if any. */
  dropSide?: 'before' | 'after';
  start: (index: number) => void;
  over: (index: number) => void;
  end: () => void;
  drop?: (index: number) => void;
  dragType?: string;
  move: (from: number, to: number) => void;
}

/** Moves one item, leaving the rest in order. */
export const reorder = <T>(items: T[], from: number, to: number): T[] => {
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

/** Shared reorder state with a per-chip accessor. */
export function useChipReorder(
  count: number,
  onReorder: (from: number, to: number) => void,
) {
  const groupId = useId();
  const dragType = `application/x-cdt-chip-${groupId.replaceAll(':', '').toLowerCase()}`;
  const [dragging, setDragging] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  const end = () => {
    setDragging(null);
    setHover(null);
  };
  const drop = (index: number) => {
    if (
      dragging !== null &&
      dragging !== index &&
      index < count &&
      dragging < count
    )
      onReorder(dragging, index);
    end();
  };

  return (index: number): ChipReorder => ({
    index,
    dragType,
    drop,
    total: count,
    isDragging: dragging === index,
    dropSide:
      dragging === null || hover !== index || dragging === index
        ? undefined
        : dragging < index
          ? 'after'
          : 'before',
    start: setDragging,
    over: setHover,
    end,
    move: onReorder,
  });
}

const isEditable = (node: EventTarget | null) =>
  node instanceof HTMLElement &&
  !!node.closest('input:not([readonly]), textarea, [contenteditable="true"]');

/** Mouse drag and Alt+Arrow keyboard controls; editable fields retain text selection. */
export function useChipDragProps(
  chip: ChipReorder | undefined,
  payload: string,
) {
  // Arm on press to preserve text selection inside the chip.
  const [armed, setArmed] = useState(false);

  if (!chip) return {};

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Alt avoids the arrow keys used by selects and text fields.
    if (event.key === 'Escape') {
      chip.end();
      setArmed(false);
      return;
    }
    if (!event.altKey) return;
    const delta =
      event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!delta) return;
    const to = chip.index + delta;
    if (to < 0 || to >= chip.total) return;
    event.preventDefault();
    chip.move(chip.index, to);
  };

  return {
    draggable: armed || undefined,
    'data-draggable': true,
    'data-dragging': chip.isDragging || undefined,
    'data-drop-before': chip.dropSide === 'before' || undefined,
    'data-drop-after': chip.dropSide === 'after' || undefined,
    onMouseDown: (event: MouseEvent) => setArmed(!isEditable(event.target)),
    onDragStart: (event: DragEvent<HTMLDivElement>) => {
      // Firefox starts no drag at all without payload on the transfer.
      event.stopPropagation();
      event.dataTransfer.setData(chip.dragType ?? 'text/plain', payload);
      event.dataTransfer.effectAllowed = 'move';
      chip.start(chip.index);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (
        chip.dragType &&
        !Array.from(event.dataTransfer.types).includes(chip.dragType)
      )
        return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      chip.over(chip.index);
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      if (
        chip.dragType &&
        !Array.from(event.dataTransfer.types).includes(chip.dragType)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      chip.drop?.(chip.index);
    },
    onDragEnd: () => {
      setArmed(false);
      chip.end();
    },
    onMouseUp: () => setArmed(false),
    onKeyDown: handleKeyDown,
  };
}
