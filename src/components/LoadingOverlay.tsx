'use client';

import { Progress } from '@mantine/core';

export interface FetchMoreProgressProps {
  visible: boolean;
}

export function FetchMoreProgress({ visible }: FetchMoreProgressProps) {
  if (!visible) return null;

  return (
    <Progress
      size="xs"
      value={100}
      aria-label="Loading more rows"
      style={{
        position: 'sticky',
        bottom: 0,
        left: 0,
        flexShrink: 0,
        marginTop: -3,
        zIndex: 1,
      }}
    />
  );
}
