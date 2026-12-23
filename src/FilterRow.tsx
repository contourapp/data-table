import {
  ActionIcon,
  Group,
  NumberInput,
  MultiSelect,
  Select,
  TextInput,
  type TextInputProps,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { IconX } from '@tabler/icons-react';
import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { useChipDragProps, type ChipReorder } from './chipReorder.js';
import { classNames } from './classNames.js';
import { getColumnId } from './columnHelpers.js';
import type { DataTableColumnDef } from './DataTable.js';
import {
  type ColumnType,
  type TableFilter,
  formatDateRangeValue,
  getOperatorsForColumn,
  parseDateRangeValue,
  parseMultiSelectValue,
} from './filterHelpers.js';

const DEBOUNCE_MS = 300;

function DebouncedTextInput({
  value: externalValue,
  onDebouncedChange,
  ...props
}: Omit<TextInputProps, 'onChange'> & {
  onDebouncedChange: (value: string) => void;
}) {
  const callback = useRef(onDebouncedChange);
  useLayoutEffect(() => {
    callback.current = onDebouncedChange;
  }, [onDebouncedChange]);
  const [localValue, setLocalValue] = useState(String(externalValue ?? ''));
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const [prevExternal, setPrevExternal] = useState(externalValue);
  if (prevExternal !== externalValue) {
    setPrevExternal(externalValue);
    setLocalValue(String(externalValue ?? ''));
  }

  // External changes and unmounts supersede pending input.
  useEffect(() => {
    return () => clearTimeout(timeoutRef.current);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- externalValue invalidates the pending input
  }, [externalValue]);

  return (
    <TextInput
      {...props}
      value={localValue}
      onChange={(e) => {
        const val = e.currentTarget.value;
        setLocalValue(val);
        clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          callback.current(val);
        }, DEBOUNCE_MS);
      }}
    />
  );
}

export interface FilterRowProps<TData extends object> {
  filter: TableFilter;
  filterableColumns: DataTableColumnDef<TData>[];
  columnOptions: {
    value: string;
    label: string;
    type: ColumnType;
  }[];
  updateFilter: (id: string, updates: Partial<TableFilter>) => void;
  removeFilter: (id: string) => void;
  /** Omit to disable chip reordering. */
  chip?: ChipReorder;
}

/** Supplies field-width estimates for browsers without field-sizing support. */
const chipField = (
  text: string,
  { min, max, className }: { min: string; max: string; className?: string },
) => ({
  size: 'xs' as const,
  variant: 'unstyled' as const,
  classNames: {
    input: className
      ? `${classNames.chipField} ${className}`
      : classNames.chipField,
  },
  style: {
    '--cdt-field-min': min,
    '--cdt-field-max': max,
    '--cdt-field-ch': text.length,
  } satisfies CSSProperties & Record<`--${string}`, string | number>,
});

export function FilterRow<TData extends object>({
  filter,
  columnOptions,
  filterableColumns,
  updateFilter,
  removeFilter,
  chip,
}: FilterRowProps<TData>) {
  const dragProps = useChipDragProps(chip, filter.id);
  const columnType = filter.columnType || 'text';
  const filterColumn = filterableColumns.find(
    (col) => getColumnId(col) === filter.columnId,
  );
  const operators = getOperatorsForColumn(filterColumn, columnType);

  const columnLabel =
    columnOptions.find((option) => option.value === filter.columnId)?.label ??
    filter.columnId;
  const renderValueInput = () => {
    const { columnType: colType, operator, value } = filter;

    if (operator === 'isEmpty' || operator === 'isNotEmpty') {
      return null;
    }

    const commonProps = {
      ...chipField(value, { min: '64px', max: '160px' }),
      'aria-label': `${columnLabel} filter value`,
    };

    if (colType === 'date-range') {
      const [startStr, endStr] = parseDateRangeValue(value);
      return (
        <DatePickerInput
          {...chipField('', { min: '220px', max: '260px' })}
          aria-label={`${columnLabel} filter value`}
          type="range"
          placeholder="Select dates"
          value={[startStr ?? null, endStr ?? null]}
          onChange={(dates) => {
            const [start, end] = dates;
            updateFilter(filter.id, {
              value: formatDateRangeValue(start || null, end || null),
            });
          }}
          valueFormat="MMM DD, YYYY"
        />
      );
    }

    if (colType === 'date') {
      return (
        <DatePickerInput
          {...commonProps}
          placeholder="Select date"
          value={value || null}
          onChange={(date) =>
            updateFilter(filter.id, {
              value: date ?? '',
            })
          }
          valueFormat="MMM DD, YYYY"
        />
      );
    }

    if (colType === 'number') {
      return (
        <NumberInput
          {...commonProps}
          placeholder="Value"
          value={value}
          onChange={(val) =>
            updateFilter(filter.id, { value: val?.toString() || '' })
          }
        />
      );
    }

    if (colType === 'boolean') {
      return (
        <Select
          {...commonProps}
          data={[
            { value: 'true', label: 'True' },
            { value: 'false', label: 'False' },
          ]}
          value={value}
          onChange={(val) => val && updateFilter(filter.id, { value: val })}
          comboboxProps={{ offset: 4, width: 'max-content' }}
        />
      );
    }

    if (colType === 'multi-select') {
      return (
        <MultiSelect
          {...commonProps}
          data={filterColumn?.meta?.filterSelectProps?.data ?? []}
          value={parseMultiSelectValue(value)}
          onChange={(values) =>
            updateFilter(filter.id, { value: JSON.stringify(values) })
          }
          placeholder="Select..."
          comboboxProps={{ offset: 4, width: 'max-content' }}
          rightSection={null}
        />
      );
    }

    if (colType === 'select') {
      const selectProps = filterColumn?.meta?.filterSelectProps;

      return (
        <Select
          {...commonProps}
          data={selectProps?.data ?? []}
          value={value}
          onChange={(val) => val && updateFilter(filter.id, { value: val })}
          placeholder="Select..."
          comboboxProps={{ offset: 4, width: 'max-content' }}
        />
      );
    }

    return (
      <DebouncedTextInput
        key={`${filter.columnId}:${filter.operator}`}
        {...commonProps}
        placeholder="Value"
        value={value}
        onDebouncedChange={(val) => updateFilter(filter.id, { value: val })}
      />
    );
  };

  return (
    <Group gap={0} wrap="nowrap" className={classNames.chip} {...dragProps}>
      <Select
        {...chipField(columnLabel, {
          min: '52px',
          max: '140px',
          className: classNames.chipColumn,
        })}
        aria-label="Filter column"
        data={columnOptions}
        value={filter.columnId}
        onChange={(value) =>
          value && updateFilter(filter.id, { columnId: value })
        }
        comboboxProps={{ offset: 4, width: 'max-content' }}
        rightSection={null}
      />
      {columnType !== 'date-range' && (
        <Select
          {...chipField(
            operators.find((operator) => operator.value === filter.operator)
              ?.label ?? filter.operator,
            { min: '52px', max: '120px', className: classNames.chipOperator },
          )}
          aria-label="Filter operator"
          data={operators}
          value={filter.operator}
          onChange={(value) =>
            value &&
            updateFilter(filter.id, {
              operator: value,
            })
          }
          comboboxProps={{ offset: 4, width: 'max-content' }}
          rightSection={null}
        />
      )}
      {renderValueInput()}
      <ActionIcon
        aria-label="Clear filter"
        size="sm"
        variant="subtle"
        color="gray"
        className={classNames.chipButton}
        onClick={() => removeFilter(filter.id)}
      >
        <IconX size={13} />
      </ActionIcon>
    </Group>
  );
}
