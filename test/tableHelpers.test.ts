import { describe, expect, it } from 'vitest';

import { hasMoreRows } from '../src/index.js';

describe('hasMoreRows', () => {
  it('reports more rows when fewer than total are loaded', () => {
    expect(hasMoreRows(20, 100)).toBe(true);
  });

  it('reports more rows when exactly one row remains', () => {
    expect(hasMoreRows(20, 21)).toBe(true);
  });

  it('reports no more rows once all are loaded', () => {
    expect(hasMoreRows(21, 21)).toBe(false);
  });

  it('assumes more rows when total is unknown', () => {
    expect(hasMoreRows(20, undefined)).toBe(true);
    expect(hasMoreRows(20, 0)).toBe(false);
  });
});
