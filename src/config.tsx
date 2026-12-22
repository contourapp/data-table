'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';

export interface DataTableConfig {
  /** Routes row links; defaults to full-page navigation. */
  navigate: (href: string) => void;
}

const defaultNavigate = (href: string) => {
  if (typeof window !== 'undefined') window.location.assign(href);
};

const DataTableConfigContext = createContext<DataTableConfig>({
  navigate: defaultNavigate,
});

export interface DataTableConfigProviderProps extends Partial<DataTableConfig> {
  children: ReactNode;
}

/** Optional host navigation shared by descendant tables. */
export function DataTableConfigProvider({
  navigate = defaultNavigate,
  children,
}: DataTableConfigProviderProps) {
  const config = useMemo<DataTableConfig>(() => ({ navigate }), [navigate]);

  return (
    <DataTableConfigContext value={config}>{children}</DataTableConfigContext>
  );
}

export function useDataTableConfig(): DataTableConfig {
  return useContext(DataTableConfigContext);
}
