'use client';

import { ActionIcon } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import type {
  ColumnFiltersState,
  ColumnVisibilityState,
  ExpandedState,
  OnChangeFn,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table';
import { flexRender, Subscribe } from '@tanstack/react-table';
import type { DragEvent, ReactNode } from 'react';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
} from 'react';

import { classNames as styles } from './classNames.js';
import { getColumnId, getColumnLabel } from './columnHelpers.js';
import { ColumnFilterToggle } from './components/ColumnFilterToggle.js';
import { DragHandle } from './components/DragHandle.js';
import { EmptyState } from './components/EmptyState.js';
import { ExpandAllButton } from './components/ExpandAllButton.js';
import { ExpandButton } from './components/ExpandButton.js';
import { FetchMoreProgress } from './components/LoadingOverlay.js';
import { SelectCheckbox } from './components/SelectCheckbox.js';
import { SortIndicator, visibleSorting } from './components/SortIndicator.js';
import { useDataTableConfig } from './config.js';
import { DEFAULT_MAX_FILTERS, DEFAULT_MAX_SORTS } from './constants.js';
import { DataTableSkeleton } from './DataTableSkeleton.js';
import { useAppTable } from './features.js';
import type { ColumnDef, Row } from './features.js';
import {
  getFilterableColumns,
  createFilterForColumn,
  isActiveFilter,
  type TableFilter,
} from './filterHelpers.js';
import { useVirtualRows } from './hooks/useVirtualRows.js';
import { hasMoreRows } from './tableHelpers.js';

/** Column definition bound to the table's registered features. */
export type DataTableColumnDef<
  TData extends object,
  TValue = unknown,
> = ColumnDef<TData, TValue>;

export interface DataTableProps<TData extends object> {
  dataType: string;
  columns: DataTableColumnDef<TData>[];
  data?: TData[];
  emptyText?: string;
  isLoading?: boolean;
  height?: string | number;
  manualSorting?: boolean;
  enableVirtualization?: boolean;
  hasMore?: boolean;
  getRowId?: (original: TData, index: number, parent?: Row<TData>) => string;
  getSubRows?: (original: TData) => TData[] | undefined;
  getRowHref?: (row: Row<TData>) => string | undefined;
  getRowLabel?: (row: Row<TData>) => string;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /** Default sorting for client-side sorting */
  initialSorting?: SortingState;
  /** Column filters (server-side) */
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>;
  /** Share with TableFilters to enable header filter toggles. */
  filters?: TableFilter[];
  onFiltersChange?: (filters: TableFilter[]) => void;
  /** @deprecated Use filters. */
  tableFilters?: TableFilter[];
  /** @deprecated Use onFiltersChange. */
  onTableFiltersChange?: (filters: TableFilter[]) => void;
  /** Upper bound on simultaneous column filters, matching `TableFilters`. */
  maxFilters?: number;
  /** Upper bound on simultaneous sorts, matching TableFilters. */
  maxSorts?: number;
  enableRowSelection?: boolean | ((row: Row<TData>) => boolean);
  enableMultiRowSelection?: boolean;
  rowSelection?: RowSelectionState;
  /** @deprecated Use rowSelection. */
  selectedRows?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  selectOnRowClick?: boolean;
  hideCheckboxes?: boolean;
  hideSubRowCheckboxes?: boolean;
  baseHref?: string;
  onRowClick?: (row: Row<TData>) => void;
  rowActions?: (props: { row: Row<TData> }) => ReactNode;
  rowActionsSize?: number;
  hasSubRows?: boolean;
  initialExpanded?: ExpandedState;
  /** @deprecated Use initialExpanded. */
  defaultExpanded?: ExpandedState;
  renderExpandButton?: (props: { row: Row<TData> }) => ReactNode;
  renderExpandAllButton?: () => ReactNode;
  renderDetailsPanel?: (props: { row: Row<TData> }) => ReactNode;
  grouping?: string[];
  columnVisibility?: ColumnVisibilityState;
  totalRowCount?: number;
  onFetchMore?: () => void | Promise<unknown>;
  isFetchingMore?: boolean;
  enableRowOrdering?: boolean;
  onRowReorder?: (args: { startIndex: number; endIndex: number }) => void;
  /** Makes rows draggable as a custom drag source (independent of row ordering) */
  onRowDragStart?: (row: Row<TData>, e: DragEvent) => void;
}

const EMPTY_DATA: never[] = [];
const EMPTY_GROUPING: string[] = [];
const EMPTY_TABLE_FILTERS: TableFilter[] = [];
const interactiveTarget = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(
    target.closest(
      'button, a, input, select, textarea, label, summary, [role="button"], [role="combobox"], [role="checkbox"], [role="switch"], [role="link"], [contenteditable]:not([contenteditable="false"])',
    ),
  );

function DataTable<TData extends object>({
  dataType,
  columns,
  data = EMPTY_DATA,
  emptyText,
  isLoading = false,
  height,
  sorting,
  onSortingChange,
  initialSorting,
  manualSorting = false,
  columnFilters,
  onColumnFiltersChange,
  tableFilters,
  filters = tableFilters ?? EMPTY_TABLE_FILTERS,
  onTableFiltersChange,
  onFiltersChange = onTableFiltersChange,
  maxFilters = DEFAULT_MAX_FILTERS,
  maxSorts = DEFAULT_MAX_SORTS,
  enableRowSelection,
  enableMultiRowSelection = false,
  selectedRows,
  rowSelection = selectedRows,
  onRowSelectionChange,
  selectOnRowClick = true,
  hideCheckboxes = false,
  hideSubRowCheckboxes = false,
  baseHref,
  getRowHref,
  getRowLabel,
  getRowId,
  getSubRows,
  onRowClick,
  rowActions,
  rowActionsSize = 50,
  hasSubRows = false,
  defaultExpanded,
  initialExpanded = defaultExpanded ?? true,
  renderExpandButton,
  renderExpandAllButton,
  renderDetailsPanel,
  grouping = EMPTY_GROUPING,
  columnVisibility,
  totalRowCount,
  hasMore,
  onFetchMore,
  isFetchingMore = false,
  enableVirtualization = false,
  enableRowOrdering = false,
  onRowReorder,
  onRowDragStart,
}: DataTableProps<TData>) {
  const { navigate } = useDataTableConfig();
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [expanded, setExpanded] = useState<ExpandedState>(initialExpanded);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const rowDragType = `application/x-cdt-row-${useId().replaceAll(':', '').toLowerCase()}`;
  const selectionEnabled = enableRowSelection ?? Boolean(onRowSelectionChange);
  const showSelection = !hideCheckboxes && Boolean(selectionEnabled);
  const enableExpanding =
    hasSubRows || Boolean(renderDetailsPanel) || grouping.length > 0;
  const showDrag = enableRowOrdering && grouping.length === 0;
  const showNavigation = Boolean(baseHref || getRowHref || onRowClick);

  type TableOptions = Parameters<typeof useAppTable<TData>>[0];
  const state: NonNullable<TableOptions['state']> = {
    grouping,
    columnVisibility,
    expanded,
  };
  if (sorting !== undefined) state.sorting = sorting;
  if (columnFilters !== undefined) state.columnFilters = columnFilters;
  if (rowSelection !== undefined) state.rowSelection = rowSelection;
  const table = useAppTable({
    columns,
    data,
    state,
    ...(initialSorting ? { initialState: { sorting: initialSorting } } : {}),
    ...(getRowId ? { getRowId } : {}),
    ...(getSubRows ? { getSubRows } : {}),
    ...(onSortingChange ? { onSortingChange } : {}),
    ...(onColumnFiltersChange ? { onColumnFiltersChange } : {}),
    ...(onRowSelectionChange ? { onRowSelectionChange } : {}),
    enableRowSelection: selectionEnabled,
    // A refetch hands the table a new data array; the rows the user opened
    // and closed stay as they were, with any rows that left gone.
    autoResetExpanded: false,
    enableMultiRowSelection,
    enableExpanding,
    getRowCanExpand: renderDetailsPanel ? () => true : undefined,
    enableGrouping: grouping.length > 0,
    manualExpanding: !enableExpanding,
    manualFiltering: true,
    manualSorting,
    isMultiSortEvent: () => true,
    maxMultiSortColCount: maxSorts,
    onExpandedChange: setExpanded,
  });
  const { rows } = table.getRowModel();
  const headerGroups = table.getHeaderGroups();
  const visibleColumns = table.getVisibleLeafColumns();
  const tracks = [
    ...(showDrag ? ['30px'] : []),
    ...(enableExpanding ? ['30px'] : []),
    ...(showSelection ? ['36px'] : []),
    ...visibleColumns.map((column) => {
      const { width = 100, maxWidth } = column.columnDef.meta ?? {};
      return `minmax(${width}px, ${maxWidth === undefined ? '1fr' : `${maxWidth}px`})`;
    }),
    ...(rowActions ? [`${rowActionsSize}px`] : []),
    ...(showNavigation ? ['32px'] : []),
  ];
  const gridTemplateColumns = tracks.join(' ');
  const minTrackWidth =
    (showDrag ? 30 : 0) +
    (enableExpanding ? 30 : 0) +
    (showSelection ? 36 : 0) +
    visibleColumns.reduce(
      (width, column) => width + (column.columnDef.meta?.width ?? 100),
      0,
    ) +
    (rowActions ? rowActionsSize : 0) +
    (showNavigation ? 32 : 0);
  const minWidth = `calc(${minTrackWidth}px + 2 * var(--mantine-spacing-lg))`;
  const leadingColumns =
    Number(showDrag) + Number(enableExpanding) + Number(showSelection);
  const filterableColumns = new Map(
    getFilterableColumns(columns).map((column) => [
      getColumnId(column),
      column,
    ]),
  );
  const filterToggle = (id: string) => {
    const column = filterableColumns.get(id);
    if (!column || !onFiltersChange) return null;
    const active = filters.some((filter) => filter.columnId === id);
    return (
      <ColumnFilterToggle
        columnLabel={getColumnLabel(column)}
        isFiltered={active}
        isActive={filters.some(
          (filter) => filter.columnId === id && isActiveFilter(filter),
        )}
        disabled={!active && filters.length >= maxFilters}
        onToggle={() =>
          onFiltersChange(
            active
              ? filters.filter((filter) => filter.columnId !== id)
              : [...filters, createFilterForColumn(column, id)],
          )
        }
      />
    );
  };

  const queryKey = JSON.stringify([
    table.atoms.sorting.get(),
    columnFilters,
    filters,
  ]);
  const requestedLength = useRef<number | null>(null);
  const previousQuery = useRef(queryKey);
  const pendingFetch = useRef(false);
  const latestFetch = useRef<() => void>(() => {});
  const fetchMore = useCallback(() => {
    const container = tableContainerRef.current;
    if (
      !container ||
      !onFetchMore ||
      isLoading ||
      isFetchingMore ||
      pendingFetch.current ||
      !data.length
    )
      return;
    if (!(hasMore ?? hasMoreRows(data.length, totalRowCount))) return;
    if (
      container.scrollHeight - container.scrollTop - container.clientHeight >=
        Math.max(400, container.clientHeight) ||
      requestedLength.current === data.length
    )
      return;
    requestedLength.current = data.length;
    pendingFetch.current = true;
    try {
      const result = onFetchMore();
      if (result instanceof Promise) {
        void result.then(
          () => {
            pendingFetch.current = false;
            latestFetch.current();
          },
          () => {
            pendingFetch.current = false;
            requestedLength.current = null;
          },
        );
      } else pendingFetch.current = false;
    } catch (error) {
      pendingFetch.current = false;
      requestedLength.current = null;
      throw error;
    }
  }, [
    onFetchMore,
    data.length,
    hasMore,
    totalRowCount,
    isLoading,
    isFetchingMore,
  ]);
  useLayoutEffect(() => {
    latestFetch.current = fetchMore;
    return () => {
      latestFetch.current = () => {};
    };
  }, [fetchMore]);
  useEffect(() => {
    if (previousQuery.current !== queryKey) {
      previousQuery.current = queryKey;
      const container = tableContainerRef.current;
      if (container) container.scrollTop = 0;
      requestedLength.current = null;
    }
    fetchMore();
  }, [fetchMore, queryKey]);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return undefined;
    const measure = () => setHeaderHeight(header.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const rowVirtualizer = useVirtualRows(
    {
      count: rows.length,
      getScrollElement: () => tableContainerRef.current,
      getItemKey: (index) => rows[index].id,
      estimateSize: () => 43,
      overscan: 10,
      scrollMargin: headerHeight,
      enabled: enableVirtualization,
    },
    expanded,
  );
  const endDrag = () => {
    setDraggingIndex(null);
    setHoverIndex(null);
  };
  const reorderRows = (from: number, to: number) => {
    const source = rows[from];
    const target = rows[to];
    if (
      !source ||
      !target ||
      source.depth ||
      target.depth ||
      source.getIsGrouped() ||
      target.getIsGrouped() ||
      from === to
    )
      return;
    onRowReorder?.({ startIndex: source.index, endIndex: target.index });
  };
  const hrefFor = (row: Row<TData>) =>
    row.getIsGrouped()
      ? undefined
      : getRowHref
        ? getRowHref(row)
        : baseHref
          ? `${baseHref.replace(/\/$/, '')}/${encodeURIComponent(row.id)}`
          : undefined;
  const activateRow = (row: Row<TData>) => {
    const href = hrefFor(row);
    if (href) navigate(href);
    else if (onRowClick) onRowClick(row);
    else if (selectOnRowClick && row.getCanSelect()) row.toggleSelected();
  };
  const detailCountBefore: number[] = [];
  let detailCount = 0;
  if (renderDetailsPanel) {
    for (const row of rows) {
      detailCountBefore.push(detailCount);
      if (row.getIsExpanded()) detailCount++;
    }
  }

  const renderRow = (row: Row<TData>, index: number) => {
    const label = getRowLabel?.(row) ?? row.id;
    const href = hrefFor(row);
    const clickable = Boolean(
      href || onRowClick || (selectOnRowClick && row.getCanSelect()),
    );
    const rowNumber =
      headerGroups.length + index + (detailCountBefore[index] ?? 0) + 1;
    return (
      <Fragment key={row.id}>
        <div
          role="row"
          aria-rowindex={rowNumber}
          className={styles.bodyRow}
          style={{ gridTemplateColumns }}
          data-clickable={clickable}
          data-dragging={draggingIndex === index || undefined}
          data-drop-above={
            (draggingIndex !== null &&
              hoverIndex === index &&
              index < draggingIndex) ||
            undefined
          }
          data-drop-below={
            (draggingIndex !== null &&
              hoverIndex === index &&
              index > draggingIndex) ||
            undefined
          }
          draggable={onRowDragStart ? true : undefined}
          onDragStart={
            onRowDragStart ? (event) => onRowDragStart(row, event) : undefined
          }
          onClick={(event) => {
            if (!interactiveTarget(event.target)) activateRow(row);
          }}
          onDragOver={
            showDrag
              ? (event) => {
                  if (
                    draggingIndex !== null &&
                    !row.depth &&
                    Array.from(event.dataTransfer.types).includes(rowDragType)
                  ) {
                    event.preventDefault();
                    setHoverIndex(index);
                  }
                }
              : undefined
          }
          onDrop={
            showDrag
              ? (event) => {
                  if (
                    draggingIndex !== null &&
                    Array.from(event.dataTransfer.types).includes(rowDragType)
                  ) {
                    event.preventDefault();
                    event.stopPropagation();
                    reorderRows(draggingIndex, index);
                    endDrag();
                  }
                }
              : undefined
          }
        >
          {showDrag && (
            <div role="cell" className={styles.systemCell}>
              {!row.depth && (
                <DragHandle
                  rowIndex={index}
                  onDragStart={(event) => {
                    event.stopPropagation();
                    event.dataTransfer.setData(rowDragType, row.id);
                    event.dataTransfer.effectAllowed = 'move';
                    setDraggingIndex(index);
                    setHoverIndex(null);
                  }}
                  onDragOver={() => {}}
                  onDragEnd={endDrag}
                  onMove={(delta) => reorderRows(index, index + delta)}
                />
              )}
            </div>
          )}
          {enableExpanding && (
            <div role="cell" className={styles.systemCell}>
              {renderExpandButton ? (
                renderExpandButton({ row })
              ) : (
                <ExpandButton row={row} />
              )}
            </div>
          )}
          {showSelection && (
            <div role="cell" className={styles.systemCell}>
              {!(hideSubRowCheckboxes && row.depth > 0) && (
                <SelectCheckbox
                  row={row}
                  label={`Select ${label}`}
                  disabled={!row.getCanSelect()}
                />
              )}
            </div>
          )}
          {row.getVisibleCells().map((cell, cellIndex) => (
            <div
              role="cell"
              aria-colindex={leadingColumns + cellIndex + 1}
              key={cell.id}
              className={styles.bodyCell}
            >
              {row.getIsGrouped() && cell.column.columnDef.meta?.aggregatedCell
                ? cell.column.columnDef.meta.aggregatedCell({ row, cell })
                : flexRender(cell.column.columnDef.cell, cell.getContext())}
            </div>
          ))}
          {rowActions && (
            <div role="cell" className={styles.actionsCell}>
              {rowActions({ row })}
            </div>
          )}
          {showNavigation && (
            <div role="cell" className={styles.systemCell}>
              {href ? (
                <ActionIcon
                  component="a"
                  href={href}
                  aria-label={`Open ${label}`}
                  variant="subtle"
                  size="xs"
                  onClick={(event) => {
                    if (
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey &&
                      event.button === 0
                    ) {
                      event.preventDefault();
                      navigate(href);
                    }
                  }}
                >
                  <IconArrowRight size={14} />
                </ActionIcon>
              ) : onRowClick ? (
                <ActionIcon
                  aria-label={`Open ${label}`}
                  variant="subtle"
                  size="xs"
                  onClick={() => onRowClick(row)}
                >
                  <IconArrowRight size={14} />
                </ActionIcon>
              ) : null}
            </div>
          )}
        </div>
        {renderDetailsPanel && row.getIsExpanded() && (
          <div
            role="row"
            aria-rowindex={rowNumber + 1}
            className={styles.detailPanel}
          >
            <div role="cell" aria-colspan={tracks.length}>
              {renderDetailsPanel({ row })}
            </div>
          </div>
        )}
      </Fragment>
    );
  };

  const renderBody = () => {
    if (!data.length)
      return (
        <div
          role="rowgroup"
          className={isLoading ? undefined : 'cdt-empty-body'}
          style={isLoading ? { minWidth } : undefined}
        >
          {isLoading ? (
            <DataTableSkeleton
              columns={tracks.length}
              bodyTemplateColumns={gridTemplateColumns}
            />
          ) : (
            <div role="row">
              <div role="cell" aria-colspan={tracks.length}>
                <EmptyState
                  dataType={dataType}
                  emptyText={
                    emptyText ??
                    (filters.some(isActiveFilter)
                      ? 'Try changing or clearing your filters.'
                      : undefined)
                  }
                  height="100%"
                />
              </div>
            </div>
          )}
        </div>
      );
    if (!enableVirtualization)
      return (
        <div role="rowgroup" style={{ minWidth }}>
          {rows.map(renderRow)}
        </div>
      );
    return (
      <div
        role="rowgroup"
        ref={rowVirtualizer.containerRef}
        style={{
          minWidth,
          position: 'relative',
          width: '100%',
        }}
      >
        {rowVirtualizer.items.map((virtualRow) => (
          <div
            key={virtualRow.key}
            role="presentation"
            ref={rowVirtualizer.measureElement}
            data-index={virtualRow.index}
            className={styles.virtualRow}
          >
            {renderRow(rows[virtualRow.index], virtualRow.index)}
          </div>
        ))}
      </div>
    );
  };

  return (
    <table.AppTable>
      <div
        role="table"
        aria-label={dataType}
        aria-busy={isLoading || isFetchingMore}
        aria-colcount={tracks.length}
        aria-rowcount={
          onFetchMore && hasMore !== false && totalRowCount === undefined
            ? -1
            : headerGroups.length + (totalRowCount ?? rows.length) + detailCount
        }
        ref={tableContainerRef}
        className={styles.container}
        style={{ height: height ?? 'var(--cdt-height, min(600px, 70dvh))' }}
        onScroll={fetchMore}
      >
        <div
          role="rowgroup"
          ref={headerRef}
          className="cdt-header"
          style={{ minWidth }}
        >
          {headerGroups.map((group, groupIndex) => (
            <div
              key={group.id}
              role="row"
              aria-rowindex={groupIndex + 1}
              className={styles.headerRow}
              style={{ gridTemplateColumns }}
            >
              {showDrag && (
                <div
                  role="columnheader"
                  aria-label="Reorder"
                  className={styles.systemCell}
                />
              )}
              {enableExpanding && (
                <div
                  role="columnheader"
                  aria-label="Expand"
                  className={styles.systemCell}
                >
                  {groupIndex === headerGroups.length - 1 &&
                    (renderExpandAllButton ? (
                      renderExpandAllButton()
                    ) : (
                      <ExpandAllButton />
                    ))}
                </div>
              )}
              {showSelection && (
                <div
                  role="columnheader"
                  aria-label="Select"
                  className={styles.systemCell}
                />
              )}
              {group.headers.map((header) => (
                <Subscribe
                  key={header.id}
                  source={table.atoms.sorting}
                  selector={(value) => value}
                >
                  {(allSorting) => {
                    const currentSorting = visibleSorting(table, allSorting);
                    const sortIndex = currentSorting.findIndex(
                      (sort) => sort.id === header.column.id,
                    );
                    const sort = currentSorting[sortIndex];
                    const canSort =
                      !header.isPlaceholder && header.column.getCanSort();
                    const label = flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    );
                    return (
                      <div
                        role="columnheader"
                        aria-colspan={header.colSpan}
                        aria-sort={
                          sort
                            ? currentSorting.length > 1
                              ? 'other'
                              : sort.desc
                                ? 'descending'
                                : 'ascending'
                            : undefined
                        }
                        className={styles.headerCell}
                        style={{ gridColumn: `span ${header.colSpan}` }}
                        data-sortable={canSort}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            className="cdt-sort-button"
                            onClick={header.column.getToggleSortingHandler()}
                            disabled={
                              !sort && currentSorting.length >= maxSorts
                            }
                            aria-label={`${getColumnLabel(header.column.columnDef)}${sort ? `, ${sort.desc ? 'descending' : 'ascending'}, priority ${sortIndex + 1}` : ', sort'}`}
                          >
                            <span className={styles.headerLabel}>{label}</span>
                            <SortIndicator column={header.column} />
                          </button>
                        ) : (
                          <div className={styles.headerLabel}>{label}</div>
                        )}
                        {!header.isPlaceholder &&
                          filterToggle(header.column.id)}
                      </div>
                    );
                  }}
                </Subscribe>
              ))}
              {rowActions && (
                <div
                  role="columnheader"
                  aria-label="Actions"
                  className={styles.systemCell}
                />
              )}
              {showNavigation && (
                <div
                  role="columnheader"
                  aria-label="Open"
                  className={styles.systemCell}
                />
              )}
            </div>
          ))}
        </div>
        {renderBody()}
        <FetchMoreProgress visible={isFetchingMore} />
      </div>
    </table.AppTable>
  );
}
export default DataTable;
