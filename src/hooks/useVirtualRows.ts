'use client';

import type { ExpandedState } from '@tanstack/react-table';
import {
  useVirtualizer,
  type VirtualizerOptions,
} from '@tanstack/react-virtual';
import { useLayoutEffect, useRef } from 'react';

type VirtualRowsOptions = Omit<
  VirtualizerOptions<HTMLDivElement, HTMLDivElement>,
  'observeElementRect' | 'observeElementOffset' | 'scrollToFn'
>;

/** Read the mutable virtualizer on every render; expose snapshots to compiled consumers. */
export function useVirtualRows(
  options: VirtualRowsOptions,
  expanded: ExpandedState,
) {
  // oxlint-disable-next-line react/incompatible-library -- Virtualizer is mutable and cannot be memoized by React Compiler.
  const virtualizer = useVirtualizer({ ...options, directDomUpdates: true });
  const previousExpanded = useRef(expanded);
  useLayoutEffect(() => {
    if (previousExpanded.current === expanded) return;
    previousExpanded.current = expanded;
    if (!options.enabled) return;
    // Settle expansion geometry before paint instead of waiting for ResizeObserver.
    const measurements = [...virtualizer.elementsCache.values()]
      .filter((element) => element.isConnected)
      .map((element) => ({
        index: Number(element.dataset.index),
        size: Math.round(element.getBoundingClientRect().height),
      }));
    for (const { index, size } of measurements)
      virtualizer.resizeItem(index, size);
  }, [expanded, virtualizer, options.enabled]);
  return {
    items: virtualizer.getVirtualItems(),
    containerRef: virtualizer.containerRef,
    measureElement: virtualizer.measureElement,
  };
}
