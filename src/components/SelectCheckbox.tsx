'use client';

import { Checkbox } from '@mantine/core';
import { Subscribe } from '@tanstack/react-table';

import type { Row } from '../features.js';

export interface SelectCheckboxProps<TData extends object> {
  row: Row<TData>;
  disabled?: boolean;
  label?: string;
}

export function SelectCheckbox<TData extends object>({
  row,
  disabled = false,
  label,
}: SelectCheckboxProps<TData>) {
  return (
    <Subscribe
      source={row.table.atoms.rowSelection}
      selector={(selection) => selection[row.id]}
    >
      {(selected) => (
        <Checkbox
          aria-label={label ?? `Select ${row.id}`}
          size="xs"
          checked={selected ?? false}
          disabled={disabled}
          onChange={row.getToggleSelectedHandler()}
          onClick={(e) => e.stopPropagation()}
        />
      )}
    </Subscribe>
  );
}
