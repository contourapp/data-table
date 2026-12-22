import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@contourapp/data-table/styles.css';
import { DataTable, type DataTableColumnDef } from '@contourapp/data-table';
import { MantineProvider } from '@mantine/core';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

type Item = { id: string; name: string; subRows?: Item[] };
const columns: DataTableColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name' },
];
const items: Item[] = Array.from({ length: 90 }, (_, index) => ({
  id: String(index),
  name: `Parent ${index}`,
  subRows: Array.from({ length: 3 }, (_child, child) => ({
    id: `${index}.${child}`,
    name: `Child ${index}.${child}`,
  })),
}));

function Fixture() {
  const [count, setCount] = useState(30);
  const [requests, setRequests] = useState(0);
  const [loading, setLoading] = useState(false);
  const fetchMore = async () => {
    setRequests((previous) => previous + 1);
    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    setCount((previous) => Math.min(previous + 30, items.length));
    setLoading(false);
  };
  return (
    <MantineProvider>
      <output>
        {count} loaded; {requests} requests
      </output>
      <DataTable
        columns={columns}
        data={items.slice(0, count)}
        dataType="items"
        height={520}
        hasSubRows
        initialExpanded={{}}
        enableVirtualization
        hasMore={count < items.length}
        onFetchMore={fetchMore}
        isFetchingMore={loading}
      />
    </MantineProvider>
  );
}
createRoot(document.getElementById('root')!).render(<Fixture />);
