import { act, fireEvent, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  TableFilters,
  useTableFilters,
  type DataTableColumnDef,
  type TableFilter,
} from '../src/index.js';
import { renderWithMantine } from './renderWithMantine.js';

interface Row {
  id: string;
}

const columns: DataTableColumnDef<Row>[] = [
  { id: 'name', accessorKey: 'name', header: 'Name' },
  { id: 'status', accessorKey: 'status', header: 'Status' },
];

const filterOn = (columnId: string, value: string): TableFilter => ({
  id: `f-${columnId}`,
  columnId,
  operator: 'contains',
  value,
  columnType: 'text',
  field: columnId,
});

const twoFilters = [filterOn('name', 'ada'), filterOn('status', 'open')];

describe('filter connector in the toolbar', () => {
  it('joins two filters with a connector', () => {
    renderBar(twoFilters, { connector: 'and', onConnectorChange: vi.fn() });

    expect(connectors()).toHaveLength(1);
    expect(connectors()[0]).toHaveTextContent('and');
  });

  it('shows one fewer connector than filters', () => {
    renderBar([...twoFilters, filterOn('other', 'x')], {
      connector: 'and',
      onConnectorChange: vi.fn(),
    });

    expect(connectors()).toHaveLength(2);
  });

  it('shows no connector for a single filter, which joins nothing', () => {
    renderBar([filterOn('name', 'ada')], {
      connector: 'and',
      onConnectorChange: vi.fn(),
    });

    expect(connectors()).toHaveLength(0);
  });

  it('stays hidden when the host does not handle connector changes', () => {
    renderBar(twoFilters);

    expect(connectors()).toHaveLength(0);
  });

  it('flips the whole bar from one connector, not just that gap', async () => {
    const onConnectorChange = vi.fn();
    renderBar([...twoFilters, filterOn('other', 'x')], {
      connector: 'and',
      onConnectorChange,
    });

    await choose(connectors()[1], 'or');

    expect(onConnectorChange).toHaveBeenCalledExactlyOnceWith('or');
  });

  it('flips back to and', async () => {
    const onConnectorChange = vi.fn();
    renderBar(twoFilters, { connector: 'or', onConnectorChange });

    await choose(connectors()[0], 'and');

    expect(onConnectorChange).toHaveBeenCalledWith('and');
  });

  it('resets the connector when filters are cleared', () => {
    const onConnectorChange = vi.fn();
    renderBar(twoFilters, { connector: 'or', onConnectorChange });

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(onConnectorChange).toHaveBeenCalledWith('and');
  });
});

describe('useTableFilters connector', () => {
  it('returns a neutral group with the selected connector', () => {
    const { result } = renderHook(() => useTableFilters({ columns }));
    act(() => result.current.setFilters(twoFilters));
    expect(result.current.filterGroup).toEqual({
      connector: 'and',
      filters: twoFilters,
    });
    act(() => result.current.setConnector('or'));
    expect(result.current.filterGroup).toEqual({
      connector: 'or',
      filters: twoFilters,
    });
  });
  it('omits incomplete conditions from the active group', () => {
    const { result } = renderHook(() => useTableFilters({ columns }));
    act(() => {
      result.current.setFilters([filterOn('name', '')]);
      result.current.setConnector('or');
    });
    expect(result.current.filterGroup).toEqual({
      connector: 'or',
      filters: [],
    });
  });
});

const renderBar = (
  filters: TableFilter[],
  props: Partial<Parameters<typeof TableFilters<Row>>[0]> = {},
) =>
  renderWithMantine(
    <TableFilters
      columns={columns}
      filters={filters}
      onFiltersChange={vi.fn()}
      {...props}
    />,
  );

const connectors = () =>
  screen.queryAllByRole('combobox', { name: 'Join filters with' });

const choose = async (connector: HTMLElement, label: string) => {
  fireEvent.click(connector);
  const option = (await screen.findAllByRole('option', { name: label })).at(-1);
  if (!option) throw new Error(`no option ${label}`);
  fireEvent.click(option);
};
