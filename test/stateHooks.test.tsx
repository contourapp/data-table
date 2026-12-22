import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import {
  useTableFilters,
  useTableSorting,
  type DataTableColumnDef,
  type TableFilter,
  type FilterGroup,
} from '../src/index.js';

type Item = { id: string; name: string };
const columns: DataTableColumnDef<Item>[] = [
  { accessorKey: 'id' },
  { accessorKey: 'name' },
];
const filter: TableFilter = {
  id: 'name',
  columnId: 'name',
  columnType: 'text',
  operator: 'contains',
  value: 'Ada',
};

beforeEach(() => window.history.replaceState(null, '', '/'));

it('keeps local state independent of the URL and other hook instances', () => {
  window.history.replaceState(
    { host: 'state' },
    '',
    `/?order_by=${encodeURIComponent('[{"id":"name","desc":true}]')}#details`,
  );
  const originalUrl = window.location.href;
  const replace = vi.spyOn(window.history, 'replaceState');
  const { result } = renderHook(() => ({
    filters: useTableFilters({ columns }),
    sorting: useTableSorting({ columns }),
    other: useTableSorting({ columns }),
  }));
  expect(result.current.sorting.sorting).toEqual([]);
  act(() => {
    result.current.filters.setFilters([filter]);
    result.current.filters.setConnector('or');
    result.current.sorting.setSorting([{ id: 'id', desc: false }]);
  });
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(result.current.filters.filterGroup).toEqual({
    filters: [{ ...filter, field: 'name' }],
    connector: 'or',
  });
  expect(result.current.sorting.sorting).toEqual([{ id: 'id', desc: false }]);
  expect(result.current.other.sorting).toEqual([]);
  expect(window.location.href).toBe(originalUrl);
  expect(replace).not.toHaveBeenCalled();
});

it('resolves filter metadata and drops unknown columns', () => {
  const { result } = renderHook(() => useTableFilters({ columns }));
  act(() =>
    result.current.setFilters([
      { ...filter, field: 'untrusted' },
      { ...filter, id: 'unknown', columnId: 'missing' },
    ]),
  );
  expect(result.current.filters).toEqual([{ ...filter, field: 'name' }]);
});

it('composes batched functional updates with a controlled host', () => {
  const { result } = renderHook(() => {
    const [state, onStateChange] = useState<FilterGroup>({
      filters: [],
      connector: 'and',
    });
    return useTableFilters({ columns, state, onStateChange });
  });
  act(() => {
    result.current.setFilters((previous) => [...previous, filter]);
    result.current.setConnector('or');
    result.current.setFilters((previous) => [
      ...previous,
      { ...filter, id: 'second', value: 'Bob' },
    ]);
  });
  expect(result.current.filterGroup.connector).toBe('or');
  expect(result.current.filters.map((entry) => entry.value)).toEqual([
    'Ada',
    'Bob',
  ]);
});

it('resolves sorting again when available columns change', () => {
  const { result, rerender } = renderHook(
    ({ available }) => useTableSorting({ columns: available }),
    { initialProps: { available: columns } },
  );
  act(() => result.current.setSorting([{ id: 'name', desc: true }]));
  rerender({ available: [columns[0]] });
  expect(result.current.sorting).toEqual([]);
});

it('preserves filter identity when unrelated local sorting changes', () => {
  const { result } = renderHook(() => ({
    filters: useTableFilters({ columns }),
    sorting: useTableSorting({ columns }),
  }));
  const original = result.current.filters.filterGroup;
  act(() => result.current.sorting.setSorting([{ id: 'id', desc: false }]));
  expect(result.current.sorting.sorting).toEqual([{ id: 'id', desc: false }]);
  expect(result.current.filters.filterGroup).toBe(original);
});

it('uses initial values only on mount', () => {
  const { result, rerender } = renderHook(
    ({ initialFilters, initialSorting }) => ({
      filters: useTableFilters({
        columns,
        initialFilters,
        initialConnector: 'or',
      }),
      sorting: useTableSorting({ columns, initialSorting }),
    }),
    {
      initialProps: {
        initialFilters: [filter],
        initialSorting: [{ id: 'name', desc: true }],
      },
    },
  );
  expect(result.current.filters.filterGroup.connector).toBe('or');
  expect(result.current.filters.filters[0].value).toBe('Ada');
  expect(result.current.sorting.sorting).toEqual([{ id: 'name', desc: true }]);
  act(() => {
    result.current.filters.setFilters([]);
    result.current.sorting.setSorting([]);
  });
  rerender({
    initialFilters: [{ ...filter, value: 'Bob' }],
    initialSorting: [{ id: 'id', desc: false }],
  });
  expect(result.current.filters.filters).toEqual([]);
  expect(result.current.sorting.sorting).toEqual([]);
});

it('reflects controlled sorting and forwards updates to its owner', () => {
  const onStateChange = vi.fn();
  const { result, rerender } = renderHook(
    ({ state }) => useTableSorting({ columns, state, onStateChange }),
    { initialProps: { state: [{ id: 'id', desc: false }] } },
  );
  rerender({ state: [{ id: 'name', desc: true }] });
  expect(result.current.sorting).toEqual([{ id: 'name', desc: true }]);
  act(() => result.current.setSorting([]));
  expect(onStateChange).toHaveBeenCalledOnce();
  expect(onStateChange.mock.calls[0][0]([{ id: 'name', desc: true }])).toEqual(
    [],
  );
  expect(result.current.sorting).toEqual([{ id: 'name', desc: true }]);
});

it('keeps deprecated filter aliases connected to the canonical state', () => {
  const { result } = renderHook(() => useTableFilters({ columns }));
  act(() => {
    result.current.setTableFilters([filter]);
    result.current.setFilterConnector('or');
  });
  expect(result.current.filters).toBe(result.current.tableFilters);
  expect(result.current.setFilters).toBe(result.current.setTableFilters);
  expect(result.current.connector).toBe('or');
  expect(result.current.filterConnector).toBe(result.current.connector);
  expect(result.current.setConnector).toBe(result.current.setFilterConnector);
  act(() => result.current.setFilters([]));
  expect(result.current.tableFilters).toEqual([]);
});
