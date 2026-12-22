import {
  columnFilteringFeature,
  columnGroupingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  createTableHook,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table';
import type {
  CellData,
  RowData,
  Cell as TableCell,
  Column as TableColumn,
  ColumnDef as TableColumnDef,
  TableFeatures,
  Row as TableRow,
} from '@tanstack/react-table';
import type { ReactNode } from 'react';

import type { ColumnType, FilterOperator } from './filterHelpers.js';

/** Declaration merging preserves the row and cell types in aggregatedCell. */
declare module '@tanstack/table-core' {
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData,
  > {
    /** Lower bound of the column's grid track, in px. Defaults to 100. */
    width?: number;
    /** Upper bound of the column's grid track, in px. Defaults to 1fr. */
    maxWidth?: number;
    /** Application field; defaults to the unmodified accessor path or id. */
    field?: string;
    /** Filter type for columns that do not set `filterVariant`. */
    type?: ColumnType;
    filterVariant?:
      | 'text'
      | 'select'
      | 'multi-select'
      | 'date'
      | 'date-range'
      | 'range'
      | 'checkbox';
    filterSelectProps?: {
      data?: (string | { value: string; label: string })[];
    };
    /** Restricts the operators offered for this column. */
    filterOperators?: FilterOperator[];
    /** Renders this column's cell on grouped rows in place of `cell`. */
    aggregatedCell?: (props: {
      row: TableRow<TFeatures, TData>;
      cell: TableCell<TFeatures, TData, TValue>;
    }) => ReactNode;
  }
}

/** The application applies filters before passing data to the table. */
const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnGroupingFeature,
  columnVisibilityFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  expandedRowModel: createExpandedRowModel(),
  groupedRowModel: createGroupedRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns,
});

type DataTableFeatures = typeof dataTableFeatures;

/** Keep the hook factory at module scope to preserve component identities. */
const dataTableHook = createTableHook({
  features: dataTableFeatures,
  enableSubRowSelection: false,
  enableSorting: true,
  getSubRows: (originalRow: { subRows?: unknown[] }) => originalRow.subRows,
  getRowId: (original: { id?: string }, index, parent) =>
    original.id ?? (parent ? `${parent.id}.${index}` : String(index)),
});

export const { createAppColumnHelper, useAppTable, useTableContext } =
  dataTableHook;

/** Entity aliases bound to the features registered by this package. */
export type Row<TData extends object> = TableRow<DataTableFeatures, TData>;

export type Cell<TData extends object, TValue = unknown> = TableCell<
  DataTableFeatures,
  TData,
  TValue
>;

export type Column<TData extends object, TValue = unknown> = TableColumn<
  DataTableFeatures,
  TData,
  TValue
>;

export type ColumnDef<TData extends object, TValue = unknown> = TableColumnDef<
  DataTableFeatures,
  TData,
  TValue
>;
