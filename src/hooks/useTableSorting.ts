'use client';

import type { SortingState } from '@tanstack/react-table';
import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';

import {
  getColumnId,
  getColumnAccessor,
  getSortableColumns,
} from '../columnHelpers.js';
import type { DataTableColumnDef } from '../DataTable.js';

export type TableSortingOptions<TData extends object> = {
  columns: DataTableColumnDef<TData>[];
} & (
  | {
      initialSorting?: SortingState;
      state?: never;
      onStateChange?: never;
    }
  | {
      initialSorting?: never;
      state: SortingState;
      onStateChange: Dispatch<SetStateAction<SortingState>>;
    }
);

export function useTableSorting<TData extends object>({
  columns,
  initialSorting = [],
  state: controlledState,
  onStateChange,
}: TableSortingOptions<TData>) {
  const [localState, setLocalState] = useState(initialSorting);
  const state = controlledState ?? localState;
  const update = onStateChange ?? setLocalState;
  const sorting = useMemo(
    () => resolveSorting(state, columns),
    [state, columns],
  );
  const setSorting = useCallback(
    (action: SetStateAction<SortingState>) => {
      update((previous) =>
        typeof action === 'function'
          ? action(resolveSorting(previous, columns))
          : action,
      );
    },
    [update, columns],
  );
  return { sorting, setSorting };
}

function resolveSorting<TData extends object>(
  state: SortingState,
  columns: DataTableColumnDef<TData>[],
): SortingState {
  const available = getSortableColumns(columns);
  const seen = new Set<string>();
  return state.flatMap((sort) => {
    const column = available.find(
      (col) =>
        getColumnId(col) === sort.id || getColumnAccessor(col) === sort.id,
    );
    const id = column && getColumnId(column);
    if (!id || seen.has(id)) return [];
    seen.add(id);
    return [{ ...sort, id }];
  });
}
