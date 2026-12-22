import { MantineProvider } from '@mantine/core';
import { render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

/** Disables transitions and portals that cannot settle in jsdom. */
export function renderWithMantine(ui: ReactElement) {
  return render(ui, { wrapper: TestProvider });
}

function TestProvider({ children }: { children: ReactNode }) {
  return <MantineProvider env="test">{children}</MantineProvider>;
}
