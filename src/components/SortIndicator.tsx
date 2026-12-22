'use client';

import {
  IconArrowDown,
  IconArrowUp,
  IconArrowsSort,
} from '@tabler/icons-react';
import { Subscribe, type SortingState } from '@tanstack/react-table';

import { classNames } from '../classNames.js';
import type { Column } from '../features.js';

/**
 * The sorts the user can see. A hidden column's sort (a grouping key, say)
 * still orders the rows but takes no place in the headers' numbering.
 */
export const visibleSorting = <TData extends object>(
  table: Column<TData>['table'],
  sorting: SortingState,
): SortingState =>
  sorting.filter((sort) => table.getColumn(sort.id)?.getIsVisible() ?? true);

export interface SortIndicatorProps<TData extends object> {
  column: Column<TData>;
}

/** Sort direction and precedence; reserves its slot while inactive. */
export function SortIndicator<TData extends object>({
  column,
}: SortIndicatorProps<TData>) {
  return (
    <Subscribe
      source={column.table.atoms.sorting}
      selector={(sorting) => sorting}
    >
      {(allSorting) => {
        const sorting = visibleSorting(column.table, allSorting);
        const index = sorting.findIndex((sort) => sort.id === column.id);
        const sort = index === -1 ? undefined : sorting[index];

        return (
          <span
            className={classNames.sortIndicator}
            data-active={sort ? true : undefined}
            aria-hidden
          >
            {!sort && <IconArrowsSort size={13} />}
            {sort?.desc === false && <IconArrowUp size={13} />}
            {sort?.desc === true && <IconArrowDown size={13} />}
            {sort && sorting.length > 1 && (
              <span className={classNames.sortPosition}>{index + 1}</span>
            )}
          </span>
        );
      }}
    </Subscribe>
  );
}
