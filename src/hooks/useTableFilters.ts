'use client';

import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';

import type { DataTableColumnDef } from '../DataTable.js';
import {
  DEFAULT_FILTER_CONNECTOR,
  isActiveFilter,
  resolveTableFilters,
  type FilterConnector,
  type FilterGroup,
  type TableFilter,
} from '../filterHelpers.js';

export type TableFilterOptions<TData extends object> = {
  columns?: DataTableColumnDef<TData>[];
} & (
  | {
      initialFilters?: TableFilter[];
      initialConnector?: FilterConnector;
      state?: never;
      onStateChange?: never;
    }
  | {
      initialFilters?: never;
      initialConnector?: never;
      state: FilterGroup;
      onStateChange: Dispatch<SetStateAction<FilterGroup>>;
    }
);

export function useTableFilters<TData extends object>({
  columns,
  initialFilters = [],
  initialConnector = DEFAULT_FILTER_CONNECTOR,
  state: controlledState,
  onStateChange,
}: TableFilterOptions<TData> = {}) {
  const [localState, setLocalState] = useState<FilterGroup>(() => ({
    filters: initialFilters,
    connector: initialConnector,
  }));
  const state = controlledState ?? localState;
  const update = onStateChange ?? setLocalState;
  const filters = useMemo(
    () =>
      columns ? resolveTableFilters(state.filters, columns) : state.filters,
    [columns, state.filters],
  );
  const setFilters = useCallback(
    (action: SetStateAction<TableFilter[]>) => {
      update((previous) => ({
        ...previous,
        filters:
          typeof action === 'function'
            ? action(
                columns
                  ? resolveTableFilters(previous.filters, columns)
                  : previous.filters,
              )
            : action,
      }));
    },
    [update, columns],
  );
  const setConnector = useCallback(
    (connector: FilterConnector) =>
      update((previous) => ({ ...previous, connector })),
    [update],
  );
  const filterGroup = useMemo<FilterGroup>(
    () => ({
      connector: state.connector,
      filters: filters.filter(isActiveFilter),
    }),
    [state.connector, filters],
  );
  return {
    filters,
    setFilters,
    connector: state.connector,
    setConnector,
    filterGroup,
    /** @deprecated Use filters. */
    tableFilters: filters,
    /** @deprecated Use setFilters. */
    setTableFilters: setFilters,
    /** @deprecated Use connector. */
    filterConnector: state.connector,
    /** @deprecated Use setConnector. */
    setFilterConnector: setConnector,
  };
}
