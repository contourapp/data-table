import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import { z } from 'zod';

import {
  getColumnId,
  getColumnAccessor,
  getLeafColumnDefs,
} from './columnHelpers.js';
import type { DataTableColumnDef } from './DataTable.js';

const columnTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'date-range',
  'boolean',
  'select',
  'multi-select',
]);
const filterOperatorSchema = z.enum([
  'equals',
  'notEquals',
  'contains',
  'notContains',
  'isEmpty',
  'isNotEmpty',
  'greaterThan',
  'greaterThanOrEqual',
  'lessThan',
  'lessThanOrEqual',
  'dateBefore',
  'dateAfter',
  'dateEquals',
  'dateRange',
  'in',
  'notIn',
]);
export const tableFilterSchema = z.object({
  id: z.string(),
  columnId: z.string(),
  operator: filterOperatorSchema,
  value: z.string(),
  columnType: columnTypeSchema.optional(),
  /** Application-defined field. */
  field: z.string().optional(),
});
const filterConnectorSchema = z.enum(['and', 'or']);

/** How the toolbar's filters are joined together. */
export type FilterConnector = z.infer<typeof filterConnectorSchema>;

export const DEFAULT_FILTER_CONNECTOR: FilterConnector = 'and';

export const parseFilterConnector = (value: unknown): FilterConnector =>
  filterConnectorSchema.safeParse(value).data ?? DEFAULT_FILTER_CONNECTOR;

export type ColumnType = z.infer<typeof columnTypeSchema>;
export type FilterOperator = z.infer<typeof filterOperatorSchema>;
export type TableFilter = z.infer<typeof tableFilterSchema>;

export interface CustomFilter {
  id: string;
  label: string;
  onRemove: () => void;
  onClick?: () => void;
  render?: () => ReactNode;
}

export interface CustomFilterOption {
  id: string;
  label: string;
  onAdd: () => void;
}

const TEXT_OPERATORS = [
  { value: 'contains', label: 'contains' },
  { value: 'notContains', label: 'does not contain' },
  { value: 'equals', label: 'is' },
  { value: 'notEquals', label: 'is not' },
  { value: 'isEmpty', label: 'is empty' },
  { value: 'isNotEmpty', label: 'is not empty' },
] satisfies { value: FilterOperator; label: string }[];

const NUMBER_OPERATORS = [
  { value: 'equals', label: '=' },
  { value: 'notEquals', label: '≠' },
  { value: 'greaterThan', label: '>' },
  { value: 'greaterThanOrEqual', label: '≥' },
  { value: 'lessThan', label: '<' },
  { value: 'lessThanOrEqual', label: '≤' },
  { value: 'isEmpty', label: 'is empty' },
  { value: 'isNotEmpty', label: 'is not empty' },
] satisfies { value: FilterOperator; label: string }[];

const DATE_OPERATORS = [
  { value: 'dateBefore', label: 'before' },
  { value: 'dateAfter', label: 'after' },
  { value: 'dateEquals', label: 'on' },
] satisfies { value: FilterOperator; label: string }[];

const DATE_RANGE_OPERATORS = [
  { value: 'dateRange', label: 'between' },
] satisfies { value: FilterOperator; label: string }[];

const BOOLEAN_OPERATORS = [{ value: 'equals', label: 'is' }] satisfies {
  value: FilterOperator;
  label: string;
}[];

const MULTI_SELECT_OPERATORS = [
  { value: 'in', label: 'is one of' },
  { value: 'notIn', label: 'is not one of' },
] satisfies { value: FilterOperator; label: string }[];

const SELECT_OPERATORS = [
  { value: 'equals', label: 'is' },
  { value: 'notEquals', label: 'is not' },
] satisfies { value: FilterOperator; label: string }[];

/** Creates an empty filter using the column’s type, operator, and application field. */
export function createFilterForColumn<TData extends object>(
  column: DataTableColumnDef<TData> | undefined,
  columnId: string,
): TableFilter {
  const columnType = column ? getColumnType(column) : 'text';

  return {
    id: generateFilterId(),
    columnId,
    operator: getDefaultOperatorForColumn(column, columnType),
    value: '',
    columnType,
    field: column ? getColumnField(column) : undefined,
  };
}

export function generateFilterId(): string {
  return `filter-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function parseDateRangeValue(
  value: string,
): [string | null, string | null] {
  const [start, end] = value.split('|');
  return [start || null, end || null];
}

export function formatDateRangeValue(
  start: string | null,
  end: string | null,
): string {
  return `${start ?? ''}|${end ?? ''}`;
}

export function getColumnType<TData extends object>(
  column: DataTableColumnDef<TData>,
): ColumnType {
  const filterVariant = column.meta?.filterVariant;
  if (filterVariant === 'text') return 'text';
  if (filterVariant === 'date-range') {
    return 'date-range';
  }
  if (filterVariant === 'date') {
    return 'date';
  }
  if (filterVariant === 'range') {
    return 'number';
  }
  if (filterVariant === 'checkbox') {
    return 'boolean';
  }
  if (filterVariant === 'multi-select') return 'multi-select';
  if (filterVariant === 'select') {
    return 'select';
  }

  if (column.meta?.type) {
    return column.meta.type;
  }

  return 'text';
}

export function getDefaultOperatorForType(type: ColumnType): FilterOperator {
  if (type === 'multi-select') return 'in';
  if (type === 'date-range') return 'dateRange';
  if (type === 'date') return 'dateBefore';
  if (type === 'text') return 'contains';
  return 'equals';
}

/** The type's default operator, unless the column has narrowed it away. */
export function getDefaultOperatorForColumn<TData extends object>(
  column: DataTableColumnDef<TData> | undefined,
  type: ColumnType,
): FilterOperator {
  return (
    getOperatorsForColumn(column, type)[0]?.value ??
    getDefaultOperatorForType(type)
  );
}

export function getOperatorsForColumn<TData extends object>(
  column: DataTableColumnDef<TData> | undefined,
  type: ColumnType,
) {
  const operators = getOperatorsForType(type);
  const allowed = column?.meta?.filterOperators;
  if (!allowed) return operators;
  return operators.filter((operator) => allowed.includes(operator.value));
}

export function getOperatorsForType(type: ColumnType) {
  switch (type) {
    case 'multi-select':
      return MULTI_SELECT_OPERATORS;
    case 'number':
      return NUMBER_OPERATORS;
    case 'date':
      return DATE_OPERATORS;
    case 'date-range':
      return DATE_RANGE_OPERATORS;
    case 'boolean':
      return BOOLEAN_OPERATORS;
    case 'select':
      return SELECT_OPERATORS;
    case 'text':
    default:
      return TEXT_OPERATORS;
  }
}

/** The unmodified accessor path or an explicit host-defined field. */
export function getColumnField<TData extends object>(
  column: DataTableColumnDef<TData>,
): string | undefined {
  return column.meta?.field ?? getColumnAccessor(column) ?? column.id;
}

const multiSelectValueSchema = z.array(z.string());

export function parseMultiSelectValue(value: string): string[] {
  try {
    return multiSelectValueSchema.safeParse(JSON.parse(value)).data ?? [];
  } catch {
    return [];
  }
}

const dateValueSchema = z.union([
  z.iso.date(),
  z.iso.datetime({ offset: true, local: true }),
]);
const isDateValue = (value: string) => dateValueSchema.safeParse(value).success;

export function isActiveFilter(filter: TableFilter): boolean {
  if (
    !getOperatorsForType(filter.columnType ?? 'text').some(
      ({ value }) => value === filter.operator,
    )
  )
    return false;
  if (filter.operator === 'isEmpty' || filter.operator === 'isNotEmpty')
    return true;
  if (!filter.value.trim()) return false;
  if (filter.operator === 'in' || filter.operator === 'notIn')
    return parseMultiSelectValue(filter.value).length > 0;
  if (filter.operator === 'dateRange') {
    if (filter.value.split('|').length !== 2) return false;
    const [start, end] = parseDateRangeValue(filter.value);
    return (
      Boolean(start || end) &&
      (!start || isDateValue(start)) &&
      (!end || isDateValue(end)) &&
      (!start || !end || !dayjs(start).isAfter(dayjs(end)))
    );
  }
  if (filter.columnType === 'number')
    return Number.isFinite(Number(filter.value));
  if (filter.columnType === 'boolean')
    return filter.value === 'true' || filter.value === 'false';
  if (filter.columnType === 'date') return isDateValue(filter.value);
  return true;
}

/** Accessor columns with at least one supported filter operator. */
export function getFilterableColumns<TData extends object>(
  columns: DataTableColumnDef<TData>[],
): DataTableColumnDef<TData>[] {
  return getLeafColumnDefs(columns).filter(
    (column) =>
      column.enableColumnFilter !== false &&
      getColumnAccessor(column) &&
      getOperatorsForColumn(column, getColumnType(column)).length > 0,
  );
}

/** Resolves restored filters against current columns; serialized metadata is not authoritative. */
export function resolveTableFilters<TData extends object>(
  filters: TableFilter[],
  columns: DataTableColumnDef<TData>[],
): TableFilter[] {
  const available = getFilterableColumns(columns);
  const seen = new Set<string>();
  return filters.flatMap((filter) => {
    const column = available.find(
      (col) =>
        getColumnId(col) === filter.columnId ||
        getColumnAccessor(col) === filter.columnId,
    );
    if (!column || seen.has(filter.id)) return [];
    seen.add(filter.id);
    const columnType = getColumnType(column);
    if (
      !getOperatorsForColumn(column, columnType).some(
        ({ value }) => value === filter.operator,
      )
    )
      return [];
    return [
      {
        ...filter,
        columnId: getColumnId(column) ?? filter.columnId,
        columnType,
        field: getColumnField(column),
      },
    ];
  });
}

export type FilterGroup = {
  connector: FilterConnector;
  filters: TableFilter[];
};
export type FilterCellValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined;

type ValuePredicate = (value: FilterCellValue) => boolean;

function prepareFilter(filter: TableFilter): ValuePredicate {
  const { operator, value: expected, columnType } = filter;
  const expectedText = expected.toLocaleLowerCase();
  const expectedNumber = Number(expected);
  const members =
    operator === 'in' || operator === 'notIn'
      ? new Set(parseMultiSelectValue(expected))
      : undefined;
  const expectedDate = columnType === 'date' ? dayjs(expected) : undefined;
  const [start, end] =
    operator === 'dateRange' ? parseDateRangeValue(expected) : [];
  const startTime = start ? dayjs(start).valueOf() : -Infinity;
  const endTime = end ? dayjs(end).endOf('day').valueOf() : Infinity;

  return (value) => {
    const empty = value === null || value === undefined || value === '';
    if (operator === 'isEmpty') return empty;
    if (operator === 'isNotEmpty') return !empty;
    if (empty) return false;
    const text = String(value);
    switch (operator) {
      case 'contains':
        return text.toLocaleLowerCase().includes(expectedText);
      case 'notContains':
        return !text.toLocaleLowerCase().includes(expectedText);
      case 'equals':
        return columnType === 'number'
          ? Number(value) === expectedNumber
          : text === expected;
      case 'notEquals':
        return columnType === 'number'
          ? Number(value) !== expectedNumber
          : text !== expected;
      case 'greaterThan':
        return Number(value) > expectedNumber;
      case 'greaterThanOrEqual':
        return Number(value) >= expectedNumber;
      case 'lessThan':
        return Number(value) < expectedNumber;
      case 'lessThanOrEqual':
        return Number(value) <= expectedNumber;
      case 'in':
        return members?.has(text) ?? false;
      case 'notIn':
        return !members?.has(text);
      case 'dateBefore':
        return dayjs(value instanceof Date ? value : text).isBefore(
          expectedDate,
        );
      case 'dateAfter':
        return dayjs(value instanceof Date ? value : text).isAfter(
          expectedDate,
        );
      case 'dateEquals':
        return dayjs(value instanceof Date ? value : text).isSame(
          expectedDate,
          'day',
        );
      case 'dateRange': {
        const time = dayjs(value instanceof Date ? value : text).valueOf();
        return time >= startTime && time <= endTime;
      }
    }
    return false;
  };
}

export function matchesFilter(
  value: FilterCellValue,
  filter: TableFilter,
): boolean {
  return !isActiveFilter(filter) || prepareFilter(filter)(value);
}

/** Prepares a reusable row predicate; rebuild it when the filter group changes. */
export function createFilterPredicate<T>(
  group: FilterGroup,
  getValue: (row: T, filter: TableFilter) => FilterCellValue,
): (row: T) => boolean {
  const conditions = group.filters.filter(isActiveFilter).map((filter) => ({
    filter,
    matches: prepareFilter(filter),
  }));
  if (!conditions.length) return () => true;
  const matchAny = group.connector === 'or';
  return (row) => {
    for (const { filter, matches } of conditions) {
      if (matches(getValue(row, filter)) === matchAny) return matchAny;
    }
    return !matchAny;
  };
}

/** Empty and incomplete groups do not restrict results, including OR groups. */
export function matchesFilters(
  group: FilterGroup,
  getValue: (filter: TableFilter) => FilterCellValue,
): boolean {
  return createFilterPredicate(group, (_row, filter) => getValue(filter))(
    undefined,
  );
}
