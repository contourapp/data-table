'use client';

import { Skeleton } from '@mantine/core';

import { classNames as styles } from './classNames.js';

export interface DataTableSkeletonProps {
  columns?: number;
  rows?: number;
  /** Aligns body-only placeholders to an existing header. */
  bodyTemplateColumns?: string;
}

/** Loading placeholder; pass bodyTemplateColumns to omit its header. */
export function DataTableSkeleton({
  columns = 4,
  rows = 10,
  bodyTemplateColumns,
}: DataTableSkeletonProps) {
  const columnIds = Array.from({ length: columns }, (_, index) => index);
  const rowIds = Array.from({ length: rows }, (_, index) => index);
  const gridTemplateColumns =
    bodyTemplateColumns ?? columnIds.map(() => '1fr').join(' ');
  const body = rowIds.map((rowId) => (
    <div
      key={rowId}
      role="row"
      className={styles.bodyRow}
      style={{ gridTemplateColumns }}
    >
      {columnIds.map((columnId) => (
        <div key={columnId} role="cell" className={styles.bodyCell}>
          <Skeleton
            height={16}
            radius="sm"
            width={`${50 + (((rowId + columnId) * 37 + 13) % 40)}%`}
          />
        </div>
      ))}
    </div>
  ));

  if (bodyTemplateColumns) return body;

  return (
    <div
      className={styles.container}
      role="table"
      aria-label="Loading"
      aria-busy
    >
      <div role="rowgroup">
        <div
          role="row"
          className={styles.headerRow}
          style={{ gridTemplateColumns }}
        >
          {columnIds.map((columnId) => (
            <div
              key={columnId}
              role="columnheader"
              className={styles.headerCell}
            >
              <Skeleton
                height={14}
                radius="sm"
                width={`${60 + ((columnId * 17) % 30)}%`}
              />
            </div>
          ))}
        </div>
      </div>
      <div role="rowgroup">{body}</div>
    </div>
  );
}
