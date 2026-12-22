import {
  functionalUpdate,
  type OnChangeFn,
  type SortingState,
} from '@tanstack/react-table';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  DataTable,
  DataTableConfigProvider,
  type DataTableColumnDef,
} from '../src/index.js';
import { renderWithMantine } from './renderWithMantine.js';

interface Row {
  id: string;
  name: string;
}

const columns: DataTableColumnDef<Row>[] = [
  { id: 'name', accessorKey: 'name', header: 'Name', enableSorting: true },
  { id: 'id', accessorKey: 'id', header: 'Id', enableSorting: false },
];

const data: Row[] = [
  { id: '1', name: 'banana' },
  { id: '2', name: 'apple' },
  { id: '3', name: 'cherry' },
];

const renderTable = (
  props: Partial<Parameters<typeof DataTable<Row>>[0]> = {},
  navigate?: (href: string) => void,
) =>
  renderWithMantine(
    <DataTableConfigProvider navigate={navigate}>
      <DataTable dataType="rows" columns={columns} data={data} {...props} />
    </DataTableConfigProvider>,
  );

describe('DataTable sorting', () => {
  it('reports header clicks to a controlled sorter', () => {
    const onSortingChange = vi.fn<OnChangeFn<SortingState>>();
    renderTable({ sorting: [], onSortingChange });

    fireEvent.click(screen.getByText('Name'));

    expect(onSortingChange).toHaveBeenCalledTimes(1);
    // Tanstack hands back an updater; applying it must yield the ascending sort.
    const updater = onSortingChange.mock.calls[0][0];
    const next = functionalUpdate(updater, []);
    expect(next).toEqual([{ id: 'name', desc: false }]);
  });

  it('does not sort on a column that opted out', () => {
    const onSortingChange = vi.fn<OnChangeFn<SortingState>>();
    renderTable({ sorting: [], onSortingChange });

    fireEvent.click(screen.getByText('Id'));

    expect(onSortingChange).not.toHaveBeenCalled();
    expect(
      screen
        .getAllByText(/^(apple|banana|cherry)$/)
        .map((cell) => cell.textContent),
    ).toEqual(['banana', 'apple', 'cherry']);
  });

  it('sorts client-side when uncontrolled', () => {
    renderTable();

    fireEvent.click(screen.getByText('Name'));

    const cells = screen.getAllByText(/^(apple|banana|cherry)$/);
    expect(cells.map((c) => c.textContent)).toEqual([
      'apple',
      'banana',
      'cherry',
    ]);
  });
});

describe('DataTable row navigation', () => {
  it('routes a row click through the configured navigate', () => {
    const navigate = vi.fn();
    renderTable({ baseHref: '/rows' }, navigate);

    fireEvent.click(screen.getByText('banana'));

    expect(navigate).toHaveBeenCalledWith('/rows/1');
  });

  it('leaves rows inert without baseHref or a click handler', () => {
    const navigate = vi.fn();
    renderTable({}, navigate);

    fireEvent.click(screen.getByText('banana'));

    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('sort indicators', () => {
  // Both sortable, unlike the shared fixture, so a multi-column sort has two
  // indicators to number.
  const sortableColumns: DataTableColumnDef<Row>[] = [
    { id: 'name', accessorKey: 'name', header: 'Name' },
    { id: 'id', accessorKey: 'id', header: 'Id' },
  ];

  const renderSortable = (sorting: SortingState) =>
    renderWithMantine(
      <DataTable
        dataType="rows"
        columns={sortableColumns}
        data={data}
        sorting={sorting}
        onSortingChange={vi.fn()}
      />,
    );

  it('marks only the sorted column', () => {
    renderSortable([{ id: 'name', desc: false }]);

    expect(
      document.querySelectorAll('.cdt-sort-indicator[data-active]'),
    ).toHaveLength(1);
    // The slot is still rendered on the unsorted column, holding its width.
    expect(document.querySelectorAll('.cdt-sort-indicator')).toHaveLength(2);
  });

  it('numbers each arrow under a multi-column sort', () => {
    renderSortable([
      { id: 'name', desc: false },
      { id: 'id', desc: true },
    ]);

    expect(positions()).toEqual(['1', '2']);
  });

  it('leaves the position off a single sort, where order means nothing', () => {
    renderSortable([{ id: 'name', desc: false }]);

    expect(positions()).toEqual([]);
  });
});

const positions = () =>
  [...document.querySelectorAll('.cdt-sort-position')].map(
    (el) => el.textContent,
  );

it('numbers header sorts without those on hidden columns', () => {
  renderTable({
    columns: [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'id', header: 'Id' },
    ],
    sorting: [
      { id: 'id', desc: false },
      { id: 'name', desc: false },
    ],
    onSortingChange: vi.fn(),
    columnVisibility: { id: false },
  });
  expect(
    screen.getByRole('button', { name: 'Name, ascending, priority 1' }),
  ).toBeInTheDocument();
  expect(positions()).toEqual([]);
});

it('stacks header sorts and retains priorities when toggling or removing one', () => {
  renderTable({
    columns: [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'id', header: 'Id' },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Name, sort' }));
  fireEvent.click(screen.getByRole('button', { name: 'Id, sort' }));
  expect(
    screen.getByRole('button', { name: 'Name, ascending, priority 1' }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Id, ascending, priority 2' }),
  );
  expect(
    screen.getByRole('button', { name: 'Id, descending, priority 2' }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Id, descending, priority 2' }),
  );
  expect(screen.getByRole('button', { name: 'Id, sort' })).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Name, ascending, priority 1' }),
  ).toBeInTheDocument();
});

it('keeps the existing sort when the configured header limit is reached', () => {
  renderTable({
    maxSorts: 1,
    columns: [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'id', header: 'Id' },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Name, sort' }));
  const other = screen.getByRole('button', { name: 'Id, sort' });
  expect(other).toBeDisabled();
  fireEvent.click(other);
  expect(
    screen.getByRole('button', { name: 'Name, ascending, priority 1' }),
  ).toBeEnabled();
});

it.each(['rowSelection', 'selectedRows'] as const)(
  'renders controlled selection through %s',
  (prop) => {
    renderTable({ [prop]: { '1': true }, onRowSelectionChange: vi.fn() });
    expect(screen.getByRole('checkbox', { name: 'Select 1' })).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'Select 2' }),
    ).not.toBeChecked();
  },
);

it('prefers an empty canonical selection over the legacy selection', () => {
  renderTable({
    rowSelection: {},
    selectedRows: { '1': true },
    onRowSelectionChange: vi.fn(),
  });
  expect(screen.getByRole('checkbox', { name: 'Select 1' })).not.toBeChecked();
});

it.each(['initialExpanded', 'defaultExpanded'] as const)(
  'uses %s only for initial expansion',
  (prop) => {
    renderTable({
      [prop]: {},
      renderDetailsPanel: ({ row }) => <div>Details for {row.id}</div>,
    });
    expect(screen.queryByText('Details for 1')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle row 1' }));
    expect(screen.getByText('Details for 1')).toBeInTheDocument();
  },
);

it('prefers an empty canonical expansion over the legacy expansion', () => {
  renderTable({
    initialExpanded: {},
    defaultExpanded: true,
    renderDetailsPanel: () => <div>Details</div>,
  });
  expect(screen.queryByText('Details')).not.toBeInTheDocument();
});

interface Fruit extends Row {
  kind: string;
}
const fruit = (id: string, name: string, kind: string): Fruit => ({
  id,
  name,
  kind,
});

describe('DataTable grouping', () => {
  const grouped: DataTableColumnDef<Fruit>[] = [
    { id: 'name', accessorKey: 'name', header: 'Name' },
    { id: 'kind', accessorKey: 'kind', header: 'Kind' },
  ];
  const table = (rows: Fruit[]) => (
    <DataTable
      dataType="rows"
      columns={grouped}
      data={rows}
      grouping={['kind']}
      columnVisibility={{ kind: false }}
      hasSubRows
    />
  );

  it('keeps the groups the user closed when the data changes', () => {
    const view = renderWithMantine(
      table([
        fruit('1', 'apple', 'pome'),
        fruit('2', 'avocado', 'berry'),
        fruit('3', 'banana', 'berry'),
      ]),
    );
    expect(screen.getByText('avocado')).toBeInTheDocument();
    // Close the berries.
    fireEvent.click(
      screen.getByRole('button', { name: 'Toggle row kind:berry' }),
    );
    expect(screen.queryByText('avocado')).not.toBeInTheDocument();
    expect(screen.getByText('apple')).toBeInTheDocument();

    // A refetch without the avocado: the berries stay closed, the pome open.
    view.rerender(
      table([fruit('1', 'apple', 'pome'), fruit('3', 'banana', 'berry')]),
    );
    expect(screen.queryByText('banana')).not.toBeInTheDocument();
    expect(screen.getByText('apple')).toBeInTheDocument();
  });
});
