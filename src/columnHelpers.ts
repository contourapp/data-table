import type { DataTableColumnDef } from './DataTable.js';
import type { ColumnDef } from './features.js';

/** The id a column is addressed by in filter and sorting state. */
export function getColumnId<TData extends object>(
  column: ColumnDef<TData>,
): string | undefined {
  const accessorKey = 'accessorKey' in column ? column.accessorKey : undefined;
  return (
    column.id ||
    (accessorKey ? String(accessorKey).replaceAll('.', '_') : undefined) ||
    (typeof column.header === 'string' ? column.header : undefined)
  );
}

/** A column's header text, when the header is a plain string. */
export function getColumnLabel<TData extends object>(
  column: ColumnDef<TData>,
): string {
  return (
    (typeof column.header === 'string' ? column.header : undefined) ??
    getColumnId(column) ??
    ''
  );
}

/** Display columns hold no value, so they can be neither sorted nor filtered. */
function isAccessorColumn<TData extends object>(
  column: ColumnDef<TData>,
): boolean {
  return (
    ('accessorKey' in column && Boolean(getColumnAccessor(column))) ||
    'accessorFn' in column
  );
}

/**
 * Columns the sort bar offers. Unlike filtering this accepts accessor-function
 * columns, which TanStack sorts by id.
 */
export function getSortableColumns<TData extends object>(
  columns: DataTableColumnDef<TData>[],
): DataTableColumnDef<TData>[] {
  return getLeafColumnDefs(columns).filter(
    (column) =>
      column.enableSorting !== false &&
      isAccessorColumn(column) &&
      getColumnId(column),
  );
}

export function getLeafColumnDefs<TData extends object>(
  columns: readonly ColumnDef<TData>[],
): DataTableColumnDef<TData>[] {
  return columns.flatMap((column) => {
    if ('columns' in column && column.columns)
      return getLeafColumnDefs(column.columns);
    return [column];
  });
}

export function getColumnAccessor<TData extends object>(
  column: ColumnDef<TData>,
): string | undefined {
  return 'accessorKey' in column && column.accessorKey != null
    ? String(column.accessorKey)
    : undefined;
}
