'use client';

import { ActionIcon, Tooltip } from '@mantine/core';
import { IconFilter, IconFilterFilled } from '@tabler/icons-react';

import { classNames } from '../classNames.js';

export interface ColumnFilterToggleProps {
  columnLabel: string;
  isFiltered: boolean;
  isActive?: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

/** Adds or removes the filters for one column without toggling its sort. */
export function ColumnFilterToggle({
  columnLabel,
  isFiltered,
  isActive = isFiltered,
  onToggle,
  disabled = false,
}: ColumnFilterToggleProps) {
  const label = isFiltered
    ? `Remove filter on ${columnLabel}`
    : `Filter by ${columnLabel}`;

  return (
    <Tooltip label={label} openDelay={400}>
      <ActionIcon
        disabled={disabled}
        aria-label={label}
        aria-pressed={isFiltered}
        size="xs"
        variant="subtle"
        color="gray"
        className={classNames.columnFilter}
        data-active={isActive || undefined}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
      >
        {isActive ? <IconFilterFilled size={13} /> : <IconFilter size={13} />}
      </ActionIcon>
    </Tooltip>
  );
}
