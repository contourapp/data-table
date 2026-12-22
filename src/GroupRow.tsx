'use client';

import { ActionIcon, Group, Select } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import type { CSSProperties } from 'react';

import { classNames } from './classNames.js';

export interface GroupRowProps {
  grouping: string;
  options: { value: string; label: string }[];
  onChange: (grouping: string | null) => void;
}

/** The chip naming what the rows are grouped by. */
export function GroupRow({ grouping, options, onChange }: GroupRowProps) {
  const label =
    options.find((option) => option.value === grouping)?.label ?? grouping;
  return (
    <Group gap={0} wrap="nowrap" className={classNames.chip}>
      <Select
        size="xs"
        variant="unstyled"
        aria-label="Group by"
        classNames={{
          input: `${classNames.chipField} ${classNames.chipColumn}`,
        }}
        style={
          {
            '--cdt-field-min': '52px',
            '--cdt-field-max': '180px',
            '--cdt-field-ch': label.length,
          } satisfies CSSProperties & Record<`--${string}`, string | number>
        }
        data={options}
        value={grouping}
        onChange={(value) => value && onChange(value)}
        comboboxProps={{ offset: 4, width: 'max-content' }}
        rightSection={null}
      />
      <ActionIcon
        aria-label="Clear grouping"
        size="sm"
        variant="subtle"
        color="gray"
        className={classNames.chipButton}
        onClick={() => onChange(null)}
      >
        <IconX size={13} />
      </ActionIcon>
    </Group>
  );
}
