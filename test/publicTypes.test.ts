import type { Dispatch, SetStateAction } from 'react';
import { expectTypeOf, it } from 'vitest';

import type {
  DataTableColumnDef,
  DataTableProps,
  FilterGroup,
  TableFilter,
  TableFilterOptions,
  TableSortingOptions,
  SortingState,
} from '../src/index.js';

type Item = { name: string };
type Columns = { columns: DataTableColumnDef<Item>[] };
type ControlledFilters = {
  state: FilterGroup;
  onStateChange: Dispatch<SetStateAction<FilterGroup>>;
};
type ControlledSorting = Columns & {
  state: SortingState;
  onStateChange: Dispatch<SetStateAction<SortingState>>;
};

it('separates initial defaults from controlled state', () => {
  expectTypeOf<ControlledFilters>().toExtend<TableFilterOptions<Item>>();
  expectTypeOf<
    ControlledFilters & { initialFilters: TableFilter[] }
  >().not.toExtend<TableFilterOptions<Item>>();
  expectTypeOf<ControlledFilters & { initialConnector: 'or' }>().not.toExtend<
    TableFilterOptions<Item>
  >();
  expectTypeOf<{ state: FilterGroup }>().not.toExtend<
    TableFilterOptions<Item>
  >();
  expectTypeOf<{
    onStateChange: ControlledFilters['onStateChange'];
  }>().not.toExtend<TableFilterOptions<Item>>();
  expectTypeOf<{
    initialFilters: TableFilter[];
    initialConnector: 'or';
  }>().toExtend<TableFilterOptions<Item>>();
  expectTypeOf<ControlledSorting>().toExtend<TableSortingOptions<Item>>();
  expectTypeOf<
    ControlledSorting & { initialSorting: SortingState }
  >().not.toExtend<TableSortingOptions<Item>>();
  expectTypeOf<Columns & { state: SortingState }>().not.toExtend<
    TableSortingOptions<Item>
  >();
  expectTypeOf<
    Columns & { onStateChange: ControlledSorting['onStateChange'] }
  >().not.toExtend<TableSortingOptions<Item>>();
  expectTypeOf<Columns & { initialSorting: SortingState }>().toExtend<
    TableSortingOptions<Item>
  >();
});

it('does not expose the obsolete filter flag', () => {
  expectTypeOf<'enableTableFilters'>().not.toExtend<
    keyof DataTableProps<Item>
  >();
});
