'use client';

import { Center, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconTableOff } from '@tabler/icons-react';

export type EmptyStateProps = {
  dataType: string;
  emptyText?: string;
  height: string;
};

export function EmptyState({ dataType, emptyText, height }: EmptyStateProps) {
  return (
    <Center
      className="cdt-empty-state"
      style={{ height }}
      onClick={(event) => event.stopPropagation()}
    >
      <Stack align="center" gap="sm" maw={360} p="lg" role="status">
        <ThemeIcon
          size={48}
          radius="xl"
          variant="light"
          color="gray"
          aria-hidden
        >
          <IconTableOff size={24} stroke={1.5} />
        </ThemeIcon>
        <Stack gap={4} align="center">
          <Text size="sm" fw={600} ta="center">
            No {dataType} to display
          </Text>
          <Text size="sm" c="dimmed" ta="center">
            {emptyText ?? `There are no ${dataType} to show yet.`}
          </Text>
        </Stack>
      </Stack>
    </Center>
  );
}
