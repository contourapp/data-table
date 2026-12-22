# @contourapp/data-table

A React table built with Mantine 9, TanStack Table 9, and TanStack Virtual 3.14.22+. Includes a filter and sort toolbar, selection, nested rows, detail panels, drag and keyboard reordering, and optional virtualization.

The package owns presentation and table state. Applications own data fetching, query serialization, routing, and domain-specific record shapes.

## Setup

Install the package and its peer dependencies using Yarn. Import both Mantine stylesheets and the table stylesheet, and render inside `MantineProvider`:

```tsx
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@contourapp/data-table/styles.css';
```

`DataTableConfigProvider` optionally supplies `navigate`. Native row links still support modifier clicks and opening in a new tab.

## Local filtering and sorting

```tsx
import {
  DataTable, DataTableLayout, TableFilters,
  useTableFilters, useTableSorting, createFilterPredicate,
  type DataTableColumnDef,
} from '@contourapp/data-table';

type Invoice = { id: string; customer: string; amount: number };
const columns: DataTableColumnDef<Invoice>[] = [
  { accessorKey: 'customer', header: 'Customer' },
  { accessorKey: 'amount', header: 'Amount', meta: { filterVariant: 'range' } },
];

function Invoices({ invoices }: { invoices: Invoice[] }) {
  const { filters, setFilters, connector, setConnector, filterGroup } = useTableFilters({ columns });
  const { sorting, setSorting } = useTableSorting({ columns });
  const matches = createFilterPredicate<Invoice>(filterGroup, (invoice, filter) =>
    filter.columnId === 'customer' ? invoice.customer : invoice.amount,
  );
  const data = invoices.filter(matches);

  return (
    <DataTableLayout height={480}>
      <TableFilters
        columns={columns}
        filters={filters}
        onFiltersChange={setFilters}
        connector={connector}
        onConnectorChange={setConnector}
        sorting={sorting}
        onSortingChange={setSorting}
      />
      <DataTable
        dataType="invoices"
        columns={columns}
        data={data}
        sorting={sorting}
        onSortingChange={setSorting}
        filters={filters}
        onFiltersChange={setFilters}
      />
    </DataTableLayout>
  );
}
```

Header clicks append sorting criteria without a modifier key. Clicking an active header changes its direction, then removes that criterion while preserving the others. The default limit is three criteria; pass the same `maxSorts` to the table and toolbar to change it. At the limit, unsorted headers are disabled instead of evicting an existing sort.

Sorting remains local when controlled. Set `manualSorting` when the application supplies already-sorted data. Filters are applied by the application: use `createFilterPredicate` locally or translate `filterGroup` for your data source. `createFilterPredicate` prepares values once for the row loop; rebuild it when filters change. `matchesFilter` and `matchesFilters` are available for individual checks. An empty or incomplete filter does not restrict results. A date range remains one condition in an OR group.

Column metadata supports `width`, `maxWidth`, `filterVariant`, `filterOperators`, and `filterSelectProps`. Variants include `text`, `range`, `date`, `date-range`, `checkbox`, `select`, and `multi-select`. Multi-select values serialize as JSON string arrays. `meta.field` is an optional application-defined field; otherwise the original accessor path is preserved. Column IDs follow TanStack conventions, including replacing dots in accessor keys with underscores. Explicit IDs are recommended for persisted state.

## State ownership

Both hooks use local React state by default and take one options object. `useTableFilters` accepts `columns`, `initialFilters`, and `initialConnector`; `useTableSorting` accepts `columns` and `initialSorting`. Initial values apply only on mount. Pass columns to validate filter IDs, operators, and metadata.

For application-controlled state, pass `state` and `onStateChange` together. Initial defaults cannot be combined with controlled state. Filter state is `{ filters, connector }`; sorting state is an array of `{ id, desc }`. `onStateChange` accepts React state updater functions, so successive edits compose correctly. The application owns persistence, including URL parameters and browser navigation:

```tsx
const [state, onStateChange] = useState<FilterGroup>({ filters: [], connector: 'and' });
const filters = useTableFilters({ columns, state, onStateChange });
```

## Layout and large datasets

`DataTableLayout` shares a bounded height between a wrapping toolbar and the scrollable table. Set its height explicitly or give its parent a bounded height. The vertical scrollbar is hidden; wheel, touch, and keyboard scrolling remain available. Standalone tables accept `height`; the default is `var(--cdt-height, min(600px, 70dvh))`. Empty states center in the remaining table body.

`enableVirtualization` works independently of fetching. Expanded detail panels are measured along with their row. `onFetchMore` requests another batch at least one viewport ahead of the bottom; supply `hasMore` or `totalRowCount` to describe exhaustion. Zero total rows means exhausted, while an omitted count is unknown. Requests are deduplicated for each loaded row count. Return a promise when fetching asynchronously and pass `isFetchingMore` for a subtle progress line that does not shift rows. Loaded rows stay visible while another batch arrives.

Use `getRowId` for stable application identity, especially with remote paging or reorderable data. The default uses `id`, then a parent-qualified positional ID. `getSubRows` adapts nested records. Pass `rowSelection` and `onRowSelectionChange` for controlled selection, or use internal selection. `initialExpanded` sets expansion on mount; `enableRowSelection={false}` disables selection explicitly.

Component prop types and table state types (`SortingState`, `RowSelectionState`, `ExpandedState`, and related update types) are exported from the package root.

## Interaction and styling

Empty filter and sort groups show gray indicators beside `+ Filter` and `+ Sort`. After adding an item, the label disappears and the group shows unboxed plus and clear icons beside its chips. Each plus opens its own column menu; each clear icon clears only its group. A divider separates filter and sort controls even when empty and hides when the sections wrap. All icons have tooltips and accessible labels. Sortable headers, filter controls, selection, expansion, and row navigation are keyboard accessible. Reorder handles and chips support Alt+Arrow keys. Escape cancels a drag; only an accepted drop commits. Row reorder callbacks use indices in the input data, even when the displayed rows are sorted. Nested and grouped rows cannot be dragged into the top-level data order.

Override `--cdt-indicator-idle-color`, `--cdt-sort-color`, `--cdt-filter-color`, and `--cdt-drop-color` to theme indicators. Inactive sort and filter icons share color and opacity. Hover controls remain visible on touch devices and on keyboard focus.

## React Compiler

The published JavaScript is processed by React Compiler, targeting React 19. Consumers receive compiled components without configuring a compiler in their application. TypeScript emits declarations; Babel runs React Compiler on the original TypeScript/JSX before transforming it. The Vite demo uses the same compiler and relies on automatic memoization for its derived data.

The mutable TanStack Virtual API is isolated in `useVirtualRows`, which the compiler safely skips. That hook exposes fresh visible rows while the virtualizer updates positions directly. Expansion is measured before paint, and browser scroll anchoring is disabled to avoid competing adjustments. The consuming `DataTable` is compiled. Explicit memoization in public state hooks preserves stable return values when source code is consumed without compilation.

`yarn test` runs against source; `yarn test:compiled` runs the same assertions against `dist`. `yarn test:package` checks for compiler runtime imports in the main table, toolbar, filters, and state hooks so silently skipped compilation fails validation.

## Development

```sh
yarn install --immutable
yarn check
yarn --cwd example install --immutable
yarn --cwd example tsc
yarn --cwd example build
yarn playwright install chromium
yarn test:browser
```

Build the library after source changes before running the example; it consumes `dist`. `yarn test:package` checks the public built entry, declarations, and stylesheet. Browser tests exercise keyboard controls, concurrent filter edits, drag cancellation, virtual details, mobile layout, icon styling, and empty-state alignment. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an existing Chromium executable.
