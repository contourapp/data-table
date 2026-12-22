import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@contourapp/data-table/styles.css';
import {
  DataTable,
  DataTableConfigProvider,
  DataTableLayout,
  createFilterPredicate,
  useTableFilters,
  useTableSorting,
  TableFilters,
  type DataTableColumnDef,
} from '@contourapp/data-table';
import {
  Badge,
  Checkbox,
  MantineProvider,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

type Invoice = {
  id: string;
  number: string;
  counterparty: string;
  owner: string;
  terms: string;
  amount: number;
  status: string;
  dueAt: string;
};

const STATUS_COLORS: Record<string, string> = {
  paid: 'teal',
  open: 'blue',
  overdue: 'red',
};

const columns: DataTableColumnDef<Invoice>[] = [
  {
    id: 'number',
    accessorKey: 'number',
    header: 'Invoice',
    meta: { width: 120 },
  },
  { id: 'counterparty', accessorKey: 'counterparty', header: 'Counterparty' },
  {
    id: 'owner',
    accessorKey: 'owner',
    header: 'Owner',
    meta: { width: 150 },
  },
  {
    id: 'terms',
    accessorKey: 'terms',
    header: 'Terms',
    meta: { width: 110 },
  },
  {
    id: 'amount',
    accessorKey: 'amount',
    header: 'Amount',
    meta: { width: 130, filterVariant: 'range' },
    cell: ({ row }) => `$${row.original.amount.toLocaleString()}`,
  },
  {
    id: 'status',
    accessorKey: 'status',
    header: 'Status',
    meta: {
      width: 130,
      filterVariant: 'select',
      filterSelectProps: { data: ['paid', 'open', 'overdue'] },
    },
    cell: ({ row }) => (
      <Badge
        variant="light"
        color={STATUS_COLORS[row.original.status]}
        size="sm"
      >
        {row.original.status}
      </Badge>
    ),
  },
  {
    id: 'dueAt',
    accessorKey: 'dueAt',
    header: 'Due',
    meta: { width: 140, filterVariant: 'date-range' },
  },
];

const data: Invoice[] = [
  {
    id: '1',
    number: 'INV-1042',
    counterparty: 'Blue Bottle Roasters',
    owner: 'A. Okonkwo',
    terms: 'Net 30',
    amount: 12450,
    status: 'open',
    dueAt: '2026-11-14',
  },
  {
    id: '2',
    number: 'INV-1043',
    counterparty: 'Mission Produce',
    owner: 'R. Delgado',
    terms: 'Net 15',
    amount: 3280,
    status: 'paid',
    dueAt: '2026-11-02',
  },
  {
    id: '3',
    number: 'INV-1044',
    counterparty: 'Golden Gate Linens',
    owner: 'A. Okonkwo',
    terms: 'Due on receipt',
    amount: 890,
    status: 'overdue',
    dueAt: '2026-10-18',
  },
  {
    id: '4',
    number: 'INV-1045',
    counterparty: 'Ferry Building Dairy',
    owner: 'S. Lindqvist',
    terms: 'Net 30',
    amount: 7625,
    status: 'paid',
    dueAt: '2026-12-01',
  },
  {
    id: '5',
    number: 'INV-1046',
    counterparty: 'Presidio Paper Co',
    owner: 'R. Delgado',
    terms: 'Net 45',
    amount: 1540,
    status: 'open',
    dueAt: '2026-11-27',
  },
  {
    id: '6',
    number: 'INV-1047',
    counterparty: 'Ocean Beach Seafood',
    owner: 'S. Lindqvist',
    terms: 'Net 30',
    amount: 22310,
    status: 'open',
    dueAt: '2026-11-09',
  },
  {
    id: '7',
    number: 'INV-1048',
    counterparty: 'Dolores Bakehouse',
    owner: 'A. Okonkwo',
    terms: 'Net 15',
    amount: 4705,
    status: 'overdue',
    dueAt: '2026-10-25',
  },
];

function App() {
  const { filters, setFilters, connector, setConnector, filterGroup } =
    useTableFilters({ columns });
  const { sorting, setSorting } = useTableSorting({
    columns,
    initialSorting: [{ id: 'status', desc: false }],
  });
  const [navigated, setNavigated] = useState<string | null>(null);
  const [virtual, setVirtual] = useState(false);
  const source = virtual
    ? Array.from({ length: 1000 }, (_, index) => ({
        ...data[index % data.length],
        id: String(index + 1),
        number: `INV-${index + 1}`,
      }))
    : data;
  const matches = createFilterPredicate<Invoice>(
    filterGroup,
    (invoice, filter) => {
      const values: Record<string, string | number> = invoice;
      return values[filter.columnId];
    },
  );
  const rows = filterGroup.filters.length ? source.filter(matches) : source;

  return (
    <MantineProvider>
      <DataTableConfigProvider navigate={setNavigated}>
        <Stack gap={0} p="md" h="100dvh">
          <Title order={4}>@contourapp/data-table</Title>
          <Text size="sm" c="dimmed" mb="sm">
            {rows.length} of {source.length} invoices
            {navigated ? ` · navigate(${navigated})` : ''}
          </Text>
          <Checkbox
            label="Virtualize 1,000 rows"
            checked={virtual}
            onChange={(event) => setVirtual(event.currentTarget.checked)}
            mb="sm"
          />
          <DataTableLayout>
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
              data={rows}
              baseHref="/invoices"
              enableVirtualization={virtual}
              initialExpanded={{}}
              renderDetailsPanel={
                virtual
                  ? ({ row }) => (
                      <Text p="md" h={90 + (row.index % 3) * 40}>
                        Details for {row.original.number}
                      </Text>
                    )
                  : undefined
              }
              sorting={sorting}
              onSortingChange={setSorting}
              filters={filters}
              onFiltersChange={setFilters}
            />
          </DataTableLayout>
        </Stack>
      </DataTableConfigProvider>
    </MantineProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
