'use client';

import { ActionIcon, Group, Select, Tooltip } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconX } from '@tabler/icons-react';
import type { SortingState } from '@tanstack/react-table';
import type { CSSProperties } from 'react';

import { useChipDragProps, type ChipReorder } from './chipReorder.js';
import { classNames } from './classNames.js';

export type ColumnSort = SortingState[number];

export interface SortRowProps {
  sort: ColumnSort;
  columnOptions: { value: string; label: string }[];
  updateSort: (columnId: string, updates: Partial<ColumnSort>) => void;
  removeSort: (columnId: string) => void;
  /** Omit to disable chip reordering. */
  chip?: ChipReorder;
}

/** A sort chip whose position determines sort precedence. */
export function SortRow({
  sort,
  columnOptions,
  updateSort,
  removeSort,
  chip,
}: SortRowProps) {
  const dragProps = useChipDragProps(chip, sort.id);
  const columnLabel =
    columnOptions.find((option) => option.value === sort.id)?.label ?? sort.id;
  const direction = sort.desc ? 'descending' : 'ascending';
  const flipped = sort.desc ? 'ascending' : 'descending';

  return (
    <Group gap={0} wrap="nowrap" className={classNames.chip} {...dragProps}>
      <Select
        size="xs"
        variant="unstyled"
        aria-label="Sort column"
        classNames={{
          input: `${classNames.chipField} ${classNames.chipColumn}`,
        }}
        style={
          {
            '--cdt-field-min': '52px',
            '--cdt-field-max': '140px',
            '--cdt-field-ch': columnLabel.length,
          } satisfies CSSProperties & Record<`--${string}`, string | number>
        }
        data={columnOptions}
        value={sort.id}
        onChange={(value) => value && updateSort(sort.id, { id: value })}
        comboboxProps={{ offset: 4, width: 'max-content' }}
        rightSection={null}
      />
      <Tooltip
        label={`${columnLabel} ${direction} — switch to ${flipped}`}
        openDelay={400}
      >
        <ActionIcon
          aria-label={`Sort direction: ${direction}. Switch to ${flipped}.`}
          size="sm"
          variant="subtle"
          color="gray"
          className={classNames.chipButton}
          data-direction
          onClick={() => updateSort(sort.id, { desc: !sort.desc })}
        >
          {sort.desc ? <IconArrowDown size={13} /> : <IconArrowUp size={13} />}
        </ActionIcon>
      </Tooltip>
      <ActionIcon
        aria-label="Clear sort"
        size="sm"
        variant="subtle"
        color="gray"
        className={classNames.chipButton}
        onClick={() => removeSort(sort.id)}
      >
        <IconX size={13} />
      </ActionIcon>
    </Group>
  );
}
