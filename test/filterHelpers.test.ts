import { describe, expect, it } from 'vitest';

import type { DataTableColumnDef } from '../src/index.js';
import {
  createFilterPredicate,
  matchesFilter,
  isActiveFilter,
  getColumnType,
  getFilterableColumns,
  type TableFilter,
  generateFilterId,
  getColumnField,
  getDefaultOperatorForColumn,
  getDefaultOperatorForType,
  getOperatorsForColumn,
  getOperatorsForType,
} from '../src/index.js';

describe('getOperatorsForType', () => {
  it('returns text comparisons and empty checks', () => {
    const ops = getOperatorsForType('text');
    expect(ops).toHaveLength(6);
    expect(ops.map((o) => o.value)).toEqual([
      'contains',
      'notContains',
      'equals',
      'notEquals',
      'isEmpty',
      'isNotEmpty',
    ]);
  });

  it('returns 8 operators for number', () => {
    const ops = getOperatorsForType('number');
    expect(ops).toHaveLength(8);
    const operatorValues = ops.map((o) => o.value);
    expect(operatorValues).toContain('equals');
    expect(operatorValues).toContain('greaterThan');
    expect(operatorValues).toContain('isEmpty');
  });

  it('returns comparisons and equality for dates', () => {
    const ops = getOperatorsForType('date');
    expect(ops.map((o) => o.value)).toEqual([
      'dateBefore',
      'dateAfter',
      'dateEquals',
    ]);
  });

  it('returns 1 operator for boolean', () => {
    const ops = getOperatorsForType('boolean');
    expect(ops).toHaveLength(1);
    expect(ops[0].value).toBe('equals');
  });

  it('returns 2 operators for select', () => {
    const ops = getOperatorsForType('select');
    expect(ops).toHaveLength(2);
    expect(ops.map((o) => o.value)).toEqual(['equals', 'notEquals']);
  });
});

describe('getDefaultOperatorForType', () => {
  it('returns "contains" for text', () => {
    expect(getDefaultOperatorForType('text')).toBe('contains');
  });

  it('returns "equals" for number', () => {
    expect(getDefaultOperatorForType('number')).toBe('equals');
  });

  it('returns "dateBefore" for date', () => {
    expect(getDefaultOperatorForType('date')).toBe('dateBefore');
  });

  it('returns "equals" for boolean', () => {
    expect(getDefaultOperatorForType('boolean')).toBe('equals');
  });

  it('returns "equals" for select', () => {
    expect(getDefaultOperatorForType('select')).toBe('equals');
  });
});

describe('generateFilterId', () => {
  it('generates a string starting with "filter-"', () => {
    const id = generateFilterId();
    expect(id).toMatch(/^filter-/);
  });

  it('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 50 }, () => generateFilterId()));
    expect(ids.size).toBe(50);
  });
});

describe('getOperatorsForColumn', () => {
  it('returns the type default when the column narrows nothing', () => {
    expect(getOperatorsForColumn(undefined, 'text')).toEqual(
      getOperatorsForType('text'),
    );
  });

  it('narrows to the column allowlist', () => {
    const column: DataTableColumnDef<object> = {
      id: 'name',
      meta: { filterOperators: ['contains', 'notContains'] },
    };
    expect(getOperatorsForColumn(column, 'text').map((o) => o.value)).toEqual([
      'contains',
      'notContains',
    ]);
  });
});

describe('getDefaultOperatorForColumn', () => {
  it('keeps the type default when it is allowed', () => {
    const column: DataTableColumnDef<object> = {
      id: 'name',
      meta: { filterOperators: ['contains', 'notContains'] },
    };
    expect(getDefaultOperatorForColumn(column, 'text')).toBe('contains');
  });

  it('falls back to the first allowed operator when the default is excluded', () => {
    const column: DataTableColumnDef<object> = {
      id: 'name',
      meta: { filterOperators: ['notContains'] },
    };
    expect(getDefaultOperatorForColumn(column, 'text')).toBe('notContains');
  });
});

describe('getColumnField', () => {
  it('prefers an explicit meta.field', () => {
    expect(
      getColumnField(
        column({ id: 'dimension_value_name', meta: { field: 'name' } }),
      ),
    ).toBe('name');
  });

  it('falls back to inference from the accessor key', () => {
    expect(getColumnField(column({ accessorKey: 'counterparty.id' }))).toBe(
      'counterparty.id',
    );
  });

  it('returns undefined for a column with no id at all', () => {
    expect(getColumnField(column({ header: 'Actions' }))).toBeUndefined();
  });
});

const column = <T extends object>(def: DataTableColumnDef<T>) => def;

describe('prepared row filtering', () => {
  const filter: TableFilter = {
    id: 'f',
    columnId: 'value',
    operator: 'contains',
    value: 'Ada',
    columnType: 'text',
  };
  it('supports reusable AND and OR predicates with incomplete filters', () => {
    const rows = ['Ada', 'Bob', 'Eve', null];
    const filters: TableFilter[] = [
      filter,
      { ...filter, id: '2', operator: 'equals', value: 'Bob' },
      { ...filter, id: '3', value: '' },
    ];
    expect(
      rows.filter(
        createFilterPredicate({ connector: 'or', filters }, (row) => row),
      ),
    ).toEqual(['Ada', 'Bob']);
    expect(
      rows.filter(
        createFilterPredicate({ connector: 'and', filters }, (row) => row),
      ),
    ).toEqual([]);
    expect(
      rows.filter(
        createFilterPredicate<string | null>(
          { connector: 'or', filters: [{ ...filter, value: '' }] },
          (row) => row,
        ),
      ),
    ).toEqual(rows);
  });
  it.each(['in', 'notIn'] as const)(
    'prepares multi-select %s membership',
    (operator) => {
      const matches = createFilterPredicate<string>(
        {
          connector: 'and',
          filters: [
            {
              ...filter,
              columnType: 'multi-select',
              operator,
              value: '["Ada","Bob"]',
            },
          ],
        },
        (row) => row,
      );
      expect(['Ada', 'Eve', 'Bob'].filter(matches)).toEqual(
        operator === 'in' ? ['Ada', 'Bob'] : ['Eve'],
      );
    },
  );
  it('preserves milliseconds when comparing Date values', () => {
    const after = {
      ...filter,
      columnType: 'date' as const,
      operator: 'dateAfter' as const,
      value: '2026-10-01T00:00:00.100Z',
    };
    expect(matchesFilter(new Date('2026-10-01T00:00:00.101Z'), after)).toBe(
      true,
    );
    expect(matchesFilter(new Date('2026-10-01T00:00:00.099Z'), after)).toBe(
      false,
    );
  });
  it('rejects ranges with extra separators', () => {
    expect(
      isActiveFilter({
        ...filter,
        columnType: 'date-range',
        operator: 'dateRange',
        value: '2026-10-01|2026-10-31|extra',
      }),
    ).toBe(false);
  });
  it('honors explicit text variants and excludes incompatible operator allowlists', () => {
    expect(
      getColumnType({
        accessorKey: 'value',
        meta: { type: 'number', filterVariant: 'text' },
      }),
    ).toBe('text');
    expect(
      getFilterableColumns([
        {
          accessorKey: 'value',
          meta: { type: 'number', filterOperators: ['contains'] },
        },
      ]),
    ).toEqual([]);
  });
});
