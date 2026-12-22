'use client';

import { Box } from '@mantine/core';
import type { ReactNode } from 'react';

export type DataTableLayoutProps = {
  children: ReactNode;
  height?: string | number;
};

/** A toolbar and table share this bounded height without measuring or mutating their parent. */
export function DataTableLayout({
  children,
  height = '100%',
}: DataTableLayoutProps) {
  return (
    <Box className="cdt-layout" style={{ height }}>
      {children}
    </Box>
  );
}
