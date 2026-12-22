import {
  act,
  fireEvent,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DataTable,
  DataTableConfigProvider,
  TableFilters,
  useTableSorting,
  matchesFilters,
  isActiveFilter,
  getColumnId,
  getColumnField,
  getFilterableColumns,
  type DataTableColumnDef,
  type TableFilter,
} from '../src/index.js';
import { renderWithMantine } from './renderWithMantine.js';

type Item = { id: string; name: string };
const columns: DataTableColumnDef<Item>[] = [
  { accessorKey: 'id', header: 'ID', meta: { width: 60, maxWidth: 60 } },
  {
    accessorKey: 'name',
    header: 'Name',
    meta: { width: 200, maxWidth: 200 },
  },
];
const data = [
  { id: 'b', name: 'Banana' },
  { id: 'a', name: 'Apple' },
];
const range: TableFilter = {
  id: 'range',
  columnId: 'date',
  operator: 'dateRange',
  columnType: 'date-range',
  value: '2026-10-01|2026-10-31',
};
const text: TableFilter = {
  id: 'text',
  columnId: 'name',
  operator: 'contains',
  columnType: 'text',
  value: 'Ada',
};
const transfer = () => ({
  types: [] as string[],
  setData(type: string) {
    this.types.push(type);
  },
  effectAllowed: '',
  dropEffect: 'none',
});
beforeEach(() => window.history.replaceState(null, '', '/'));

describe('filter semantics', () => {
  it('keeps a bounded range atomic under OR', () => {
    const group = { filters: [range, text], connector: 'or' as const };
    expect(
      matchesFilters(group, (filter) =>
        filter.columnId === 'date' ? '2026-09-01' : 'Bob',
      ),
    ).toBe(false);
    expect(
      matchesFilters(group, (filter) =>
        filter.columnId === 'date' ? '2026-11-01' : 'Bob',
      ),
    ).toBe(false);
    expect(
      matchesFilters(group, (filter) =>
        filter.columnId === 'date' ? '2026-10-31T23:59:00' : 'Bob',
      ),
    ).toBe(true);
    expect(
      matchesFilters(group, (filter) =>
        filter.columnId === 'date' ? '2026-12-01' : 'Ada',
      ),
    ).toBe(true);
  });
  it('omits incomplete filters from OR and leaves empty groups unrestricted', () => {
    expect(
      matchesFilters(
        { connector: 'or', filters: [{ ...text, value: '' }, text] },
        () => 'Bob',
      ),
    ).toBe(false);
    expect(matchesFilters({ connector: 'or', filters: [] }, () => 'Bob')).toBe(
      true,
    );
  });
  it.each([
    { ...range, value: 'bad|date' },
    { ...range, value: '2026-12-01|2026-10-01' },
    {
      ...text,
      columnType: 'number' as const,
      operator: 'equals' as const,
      value: '1abc',
    },
    {
      ...text,
      columnType: 'boolean' as const,
      operator: 'equals' as const,
      value: 'maybe',
    },
  ])('omits invalid values: $value', (filter) =>
    expect(isActiveFilter(filter)).toBe(false),
  );
  it('supports multi-select membership', () => {
    const filter: TableFilter = {
      ...text,
      columnType: 'multi-select',
      operator: 'in',
      value: '["Ada","Bob"]',
    };
    expect(
      matchesFilters({ connector: 'and', filters: [filter] }, () => 'Bob'),
    ).toBe(true);
    expect(
      matchesFilters({ connector: 'and', filters: [filter] }, () => 'Eve'),
    ).toBe(false);
  });
  it('resolves nested IDs without rewriting the accessor field', () => {
    const column = { accessorKey: 'user.name', header: 'User' };
    expect(getColumnId(column)).toBe('user_name');
    expect(getColumnField(column)).toBe('user.name');
  });
  it('does not offer filtering when the operator allowlist is empty', () => {
    expect(
      getFilterableColumns([
        { accessorKey: 'name', meta: { filterOperators: [] } },
      ]),
    ).toEqual([]);
  });
});

function FilterHarness() {
  const [filters, setFilters] = useState([
    text,
    { ...text, id: 'text2', columnId: 'id', value: 'Bob' },
  ]);
  return (
    <>
      <TableFilters
        columns={columns}
        filters={filters}
        onFiltersChange={setFilters}
      />
      <output data-testid="state">
        {JSON.stringify(filters.map((filter) => filter.value))}
      </output>
    </>
  );
}

it('keeps overlapping debounced edits', async () => {
  renderWithMantine(<FilterHarness />);
  const inputs = screen.getAllByPlaceholderText('Value');
  fireEvent.change(inputs[0], { target: { value: 'Alice' } });
  fireEvent.change(inputs[1], { target: { value: 'Bobby' } });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  expect(screen.getByTestId('state').textContent).toBe('["Alice","Bobby"]');
});
it('does not resurrect a removed filter when a different value is pending', async () => {
  renderWithMantine(<FilterHarness />);
  fireEvent.change(screen.getAllByPlaceholderText('Value')[0], {
    target: { value: 'Alice' },
  });
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear filter' })[1]);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  expect(screen.getByTestId('state').textContent).toBe('["Alice"]');
});

it('uses only visible column tracks including loading placeholders', () => {
  const { container } = renderWithMantine(
    <DataTable
      columns={columns}
      data={[]}
      dataType="rows"
      isLoading
      columnVisibility={{ id: false }}
      enableRowSelection
    />,
  );
  expect(
    container.querySelector<HTMLElement>('.cdt-header-row')?.style
      .gridTemplateColumns,
  ).toBe('36px minmax(200px, 200px)');
  expect(container.querySelector('.cdt-body-row')?.children).toHaveLength(2);
});
it('renders grouped headers in separate rows', () => {
  renderWithMantine(
    <DataTable
      columns={[{ header: 'Identity', columns }]}
      data={data}
      dataType="rows"
    />,
  );
  expect(
    screen.getByRole('columnheader', { name: 'Identity' }),
  ).toHaveAttribute('aria-colspan', '2');
  expect(
    screen.getByRole('columnheader', { name: 'Name' }).parentElement,
  ).not.toBe(
    screen.getByRole('columnheader', { name: 'Identity' }).parentElement,
  );
});
it('sorts through a native keyboard-operable button', () => {
  renderWithMantine(
    <DataTable columns={columns} data={data} dataType="rows" />,
  );
  const button = screen.getByRole('button', { name: 'Name, sort' });
  expect(button.tagName).toBe('BUTTON');
  fireEvent.click(button);
  expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    'a',
    'Apple',
    'b',
    'Banana',
  ]);
});
it('labels selection and supports uncontrolled row-click selection', () => {
  renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      enableRowSelection
    />,
  );
  expect(screen.getByRole('table', { name: 'rows' })).toBeInTheDocument();
  fireEvent.click(screen.getByText('Banana'));
  expect(screen.getByRole('checkbox', { name: 'Select b' })).toBeChecked();
  fireEvent.click(screen.getByText('Apple'));
  expect(screen.getByRole('checkbox', { name: 'Select b' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Select a' })).toBeChecked();
});
it('honors disabled selection consistently', () => {
  renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      enableRowSelection={(row) => row.id === 'a'}
    />,
  );
  fireEvent.click(screen.getByText('Banana'));
  expect(screen.getByRole('checkbox', { name: 'Select b' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Select b' })).not.toBeChecked();
});
it('keeps nested fallback identities distinct', () => {
  const onRowClick = vi.fn();
  renderWithMantine(
    <DataTable
      columns={[{ accessorKey: 'name', header: 'Name' }]}
      data={[{ name: 'Parent', subRows: [{ name: 'Child' }] }]}
      dataType="rows"
      hasSubRows
      onRowClick={onRowClick}
    />,
  );
  fireEvent.click(screen.getByText('Parent'));
  fireEvent.click(screen.getByText('Child'));
  expect(onRowClick.mock.calls[0][0].id).toBe('0');
  expect(onRowClick.mock.calls[1][0].id).toBe('0.0');
  fireEvent.click(screen.getByRole('button', { name: 'Toggle row 0' }));
  expect(screen.queryByText('Child')).not.toBeInTheDocument();
});
it('uses a host identity resolver for navigation and native links', () => {
  const navigate = vi.fn();
  renderWithMantine(
    <DataTableConfigProvider navigate={navigate}>
      <DataTable
        columns={[{ accessorKey: 'record.name', header: 'Name' }]}
        data={[{ record: { key: 'a', name: 'Ada' } }]}
        dataType="rows"
        getRowId={(row) => row.record.key}
        baseHref="/rows"
      />
    </DataTableConfigProvider>,
  );
  expect(screen.getByRole('link', { name: 'Open a' })).toHaveAttribute(
    'href',
    '/rows/a',
  );
  fireEvent.click(screen.getByText('Ada'));
  expect(navigate).toHaveBeenCalledWith('/rows/a');
  expect(screen.getByText('Ada')).toBeInTheDocument();
});
it('renders nested accessor filter toggles', () => {
  renderWithMantine(
    <DataTable
      columns={[{ accessorKey: 'user.name', header: 'User' }]}
      data={[{ user: { name: 'Ada' } }]}
      dataType="rows"
      onFiltersChange={vi.fn()}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Filter by User' }),
  ).toBeInTheDocument();
});
it('does not activate a row when a cell button is clicked', () => {
  const navigate = vi.fn();
  renderWithMantine(
    <DataTableConfigProvider navigate={navigate}>
      <DataTable
        columns={[
          {
            accessorKey: 'name',
            cell: () => <button type="button">Edit</button>,
          },
        ]}
        data={[data[0]]}
        dataType="rows"
        baseHref="/rows"
      />
    </DataTableConfigProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(navigate).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
});
it('does not reorder on cancelled or outside row drops, and uses source indices for accepted drops', () => {
  const onRowReorder = vi.fn();
  renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      initialSorting={[{ id: 'name', desc: false }]}
      enableRowOrdering
      onRowReorder={onRowReorder}
    />,
  );
  const handles = screen.getAllByRole('button', { name: 'Drag to reorder' });
  const dataTransfer = transfer();
  const target = screen.getByText('Banana').closest('[role="row"]')!;
  fireEvent.dragStart(handles[0], { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.dragEnd(handles[0]);
  expect(onRowReorder).not.toHaveBeenCalled();
  fireEvent.dragStart(handles[0], { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
  fireEvent.dragEnd(handles[0]);
  expect(onRowReorder).toHaveBeenCalledExactlyOnceWith({
    startIndex: 1,
    endIndex: 0,
  });
});
it('does not reorder a cancelled chip drag', () => {
  const onSortingChange = vi.fn();
  renderWithMantine(
    <TableFilters
      columns={columns}
      filters={[]}
      onFiltersChange={vi.fn()}
      sorting={[
        { id: 'id', desc: false },
        { id: 'name', desc: false },
      ]}
      onSortingChange={onSortingChange}
    />,
  );
  const chips = screen
    .getAllByRole('combobox', { name: 'Sort column' })
    .map((element) => element.closest('.cdt-chip')!);
  const dataTransfer = transfer();
  fireEvent.mouseDown(chips[0]);
  fireEvent.dragStart(chips[0], { dataTransfer });
  fireEvent.dragOver(chips[1], { dataTransfer });
  fireEvent.dragEnd(chips[0]);
  expect(onSortingChange).not.toHaveBeenCalled();
  expect(chips[0]).not.toHaveAttribute('data-dragging');
});
it('separates controlled local sorting from manual sorting', () => {
  const { rerender } = renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      sorting={[{ id: 'name', desc: false }]}
    />,
  );
  expect(screen.getAllByRole('cell')[1]).toHaveTextContent('Apple');
  rerender(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      sorting={[{ id: 'name', desc: false }]}
      manualSorting
    />,
  );
  expect(screen.getAllByRole('cell')[1]).toHaveTextContent('Banana');
});
it('does not fetch after exhaustion or duplicate requests for the same batch', () => {
  const onFetchMore = vi.fn();
  const { rerender } = renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      onFetchMore={onFetchMore}
      hasMore={false}
    />,
  );
  fireEvent.scroll(screen.getByRole('table'));
  expect(onFetchMore).not.toHaveBeenCalled();
  rerender(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      onFetchMore={onFetchMore}
      hasMore
    />,
  );
  fireEvent.scroll(screen.getByRole('table'));
  fireEvent.scroll(screen.getByRole('table'));
  expect(onFetchMore).toHaveBeenCalledTimes(1);
  expect(
    within(screen.getByRole('table')).getByText('Apple'),
  ).toBeInTheDocument();
});

it('deduplicates the first fetch across mounting and scroll events', () => {
  const onFetchMore = vi.fn();
  renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      onFetchMore={onFetchMore}
      hasMore
    />,
  );
  fireEvent.scroll(screen.getByRole('table'));
  expect(onFetchMore).toHaveBeenCalledTimes(1);
});

it('continues loading when rows arrive before the fetch promise settles', async () => {
  let finish: () => void = vi.fn();
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const onFetchMore = vi.fn(() => pending);
  const { rerender } = renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      hasMore
      onFetchMore={onFetchMore}
    />,
  );
  expect(onFetchMore).toHaveBeenCalledTimes(1);
  rerender(
    <DataTable
      columns={columns}
      data={[...data, { id: 'c', name: 'Cherry' }]}
      dataType="rows"
      hasMore
      onFetchMore={onFetchMore}
    />,
  );
  expect(onFetchMore).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
    await pending;
  });
  expect(onFetchMore).toHaveBeenCalledTimes(2);
});

it('retries a failed fetch on the next scroll without looping automatically', async () => {
  const onFetchMore = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(undefined);
  renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      hasMore
      onFetchMore={onFetchMore}
    />,
  );
  await act(async () => {
    await Promise.resolve();
  });
  expect(onFetchMore).toHaveBeenCalledTimes(1);
  fireEvent.scroll(screen.getByRole('table'));
  expect(onFetchMore).toHaveBeenCalledTimes(2);
  await act(async () => {
    await Promise.resolve();
  });
  expect(onFetchMore).toHaveBeenCalledTimes(2);
});

it('does not activate a row when clicking a checkbox label', () => {
  const onRowClick = vi.fn();
  renderWithMantine(
    <DataTable
      columns={[
        {
          accessorKey: 'name',
          cell: () => (
            <label>
              <input type="checkbox" />
              Enabled
            </label>
          ),
        },
      ]}
      data={data.slice(0, 1)}
      dataType="rows"
      onRowClick={onRowClick}
    />,
  );
  fireEvent.click(screen.getByText('Enabled'));
  expect(screen.getByRole('checkbox')).toBeChecked();
  expect(onRowClick).not.toHaveBeenCalled();
});

it('cancels pending text input on operator changes without remounting the selector', async () => {
  renderWithMantine(<FilterHarness />);
  const input = screen.getAllByPlaceholderText('Value')[0];
  const operator = screen.getAllByRole('combobox', {
    name: 'Filter operator',
  })[0];
  fireEvent.change(input, { target: { value: 'discard this' } });
  fireEvent.click(operator);
  fireEvent.click(await screen.findByRole('option', { name: 'is not' }));
  expect(screen.getAllByRole('combobox', { name: 'Filter operator' })[0]).toBe(
    operator,
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  expect(screen.getByTestId('state').textContent).toBe('["Ada","Bob"]');
});

it('exposes custom filter actions as native buttons', () => {
  const onClick = vi.fn();
  const onRemove = vi.fn();
  renderWithMantine(
    <TableFilters
      columns={columns}
      filters={[]}
      onFiltersChange={vi.fn()}
      customFilters={[{ id: 'custom', label: 'My filter', onClick, onRemove }]}
    />,
  );
  const button = screen.getByRole('button', { name: 'My filter' });
  expect(button.tagName).toBe('BUTTON');
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Remove filter' }));
  expect(onRemove).toHaveBeenCalledTimes(1);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it('passes resolved sorting to functional updates', () => {
  const nestedColumns: DataTableColumnDef<object>[] = [
    { accessorKey: 'user.name', header: 'Name' },
  ];
  const { result } = renderHook(() =>
    useTableSorting({ columns: nestedColumns }),
  );
  act(() =>
    result.current.setSorting([
      { id: 'missing', desc: false },
      { id: 'user.name', desc: false },
    ]),
  );
  const update = vi.fn((previous: { id: string; desc: boolean }[]) =>
    previous.map((sort) => ({ ...sort, desc: true })),
  );
  act(() => result.current.setSorting(update));
  expect(update).toHaveBeenCalledExactlyOnceWith([
    { id: 'user_name', desc: false },
  ]);
  expect(result.current.sorting).toEqual([{ id: 'user_name', desc: true }]);
});

it('rechecks pagination when the query changes without changing the row count', () => {
  const onFetchMore = vi.fn();
  const { rerender } = renderWithMantine(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      hasMore
      onFetchMore={onFetchMore}
    />,
  );
  const table = screen.getByRole('table');
  table.scrollTop = 100;
  rerender(
    <DataTable
      columns={columns}
      data={data}
      dataType="rows"
      hasMore
      onFetchMore={onFetchMore}
      filters={[text]}
    />,
  );
  expect(table.scrollTop).toBe(0);
  expect(onFetchMore).toHaveBeenCalledTimes(2);
});
