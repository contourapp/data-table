'use client';

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  Text,
  UnstyledButton,
  Tooltip,
} from '@mantine/core';
import {
  IconArrowsSort,
  IconEraser,
  IconFilter,
  IconFilterFilled,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import type { SortingState } from '@tanstack/react-table';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useChipReorder, reorder } from './chipReorder.js';
import { classNames } from './classNames.js';
import {
  getColumnId,
  getColumnLabel,
  getSortableColumns,
} from './columnHelpers.js';
import { DEFAULT_MAX_FILTERS, DEFAULT_MAX_SORTS } from './constants.js';
import type { DataTableColumnDef } from './DataTable.js';
import { FilterConnectorToggle } from './FilterConnectorToggle.js';
import {
  getFilterableColumns,
  type CustomFilter,
  type CustomFilterOption,
  type FilterConnector,
  type TableFilter,
  createFilterForColumn,
  getColumnType,
  getDefaultOperatorForColumn,
  getColumnField,
  DEFAULT_FILTER_CONNECTOR,
} from './filterHelpers.js';
import { FilterRow } from './FilterRow.js';
import { SortRow, type ColumnSort } from './SortRow.js';

export interface TableFiltersProps<TData extends object> {
  columns: DataTableColumnDef<TData>[];
  filters: TableFilter[];
  onFiltersChange: (filters: TableFilter[]) => void;
  customFilters?: CustomFilter[];
  customFilterOptions?: CustomFilterOption[];
  /** Upper bound on simultaneous column filters. */
  maxFilters?: number;
  /** Omit onConnectorChange to hide the connector control. */
  connector?: FilterConnector;
  onConnectorChange?: (connector: FilterConnector) => void;
  /** Share with DataTable; omit onSortingChange to disable sort editing. */
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  /** Upper bound on simultaneous sorts. */
  maxSorts?: number;
}

/** Fades only edges with clipped content, preserving visible controls. */
const markOverflow = (group: HTMLElement) => {
  const max = group.scrollWidth - group.clientWidth;
  group.toggleAttribute('data-overflow-start', group.scrollLeft > 1);
  group.toggleAttribute('data-overflow-end', group.scrollLeft < max - 1);
};

const EMPTY_CUSTOM_FILTERS: CustomFilter[] = [];
const EMPTY_CUSTOM_FILTER_OPTIONS: CustomFilterOption[] = [];
const EMPTY_SORTING: SortingState = [];

export function TableFilters<TData extends object>({
  columns,
  filters,
  onFiltersChange,
  customFilters = EMPTY_CUSTOM_FILTERS,
  customFilterOptions = EMPTY_CUSTOM_FILTER_OPTIONS,
  maxFilters = DEFAULT_MAX_FILTERS,
  connector = DEFAULT_FILTER_CONNECTOR,
  onConnectorChange,
  sorting = EMPTY_SORTING,
  onSortingChange,
  maxSorts = DEFAULT_MAX_SORTS,
}: TableFiltersProps<TData>) {
  const [openMenu, setOpenMenu] = useState<'filter' | 'sort' | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const currentFilters = useRef(filters);
  useLayoutEffect(() => {
    currentFilters.current = filters;
  }, [filters]);
  const changeFilters = (
    update: (previous: TableFilter[]) => TableFilter[],
  ) => {
    const next = update(currentFilters.current);
    currentFilters.current = next;
    onFiltersChange(next);
  };

  const filterableColumns = getFilterableColumns(columns);
  const columnOptions = filterableColumns.map((col) => ({
    value: getColumnId(col) ?? '',
    label: getColumnLabel(col),
    type: getColumnType(col),
  }));

  const sortingEnabled = !!onSortingChange;
  const sortColumnOptions = getSortableColumns(columns).map((col) => ({
    value: getColumnId(col) ?? '',
    label: getColumnLabel(col),
  }));
  const unsortedColumnOptions = sortColumnOptions.filter(
    (option) => !sorting.some((sort) => sort.id === option.value),
  );

  const closeMenus = () => {
    setOpenMenu(null);
  };

  const canAddFilter =
    filters.length < maxFilters && filterableColumns.length > 0;
  const canAddSort =
    sortingEnabled &&
    sorting.length < maxSorts &&
    unsortedColumnOptions.length > 0;

  const addFilter = (columnId?: string) => {
    if (!canAddFilter) return;

    const column =
      filterableColumns.find((col) => getColumnId(col) === columnId) ||
      filterableColumns[0];

    changeFilters((previous) => [
      ...previous,
      createFilterForColumn(
        column,
        columnId || (columnOptions[0]?.value ?? ''),
      ),
    ]);
    closeMenus();
  };

  const updateFilter = (id: string, updates: Partial<TableFilter>) => {
    changeFilters((previous) =>
      previous.map((filter) => {
        if (filter.id !== id) return filter;

        const updated = { ...filter, ...updates };

        if (updates.columnId && updates.columnId !== filter.columnId) {
          const column = filterableColumns.find(
            (col) => getColumnId(col) === updates.columnId,
          );
          const columnType = column ? getColumnType(column) : 'text';
          updated.columnType = columnType;
          updated.operator = getDefaultOperatorForColumn(column, columnType);
          updated.value = '';
          updated.field = column ? getColumnField(column) : undefined;
        }

        return updated;
      }),
    );
  };

  const removeFilter = (id: string) => {
    changeFilters((previous) => previous.filter((filter) => filter.id !== id));
  };

  const addSort = (columnId: string) => {
    if (!canAddSort) return;
    onSortingChange?.([...sorting, { id: columnId, desc: false }]);
    closeMenus();
  };

  const updateSort = (columnId: string, updates: Partial<ColumnSort>) => {
    if (
      updates.id !== columnId &&
      sorting.some((sort) => sort.id === updates.id)
    )
      return;
    onSortingChange?.(
      sorting.map((sort) =>
        sort.id === columnId ? { ...sort, ...updates } : sort,
      ),
    );
  };

  const removeSort = (columnId: string) => {
    onSortingChange?.(sorting.filter((sort) => sort.id !== columnId));
  };

  const filterChip = useChipReorder(filters.length, (from, to) =>
    changeFilters((previous) => reorder(previous, from, to)),
  );
  const sortChip = useChipReorder(sorting.length, (from, to) =>
    onSortingChange?.(reorder(sorting, from, to)),
  );

  const clearFilters = () => {
    changeFilters(() => []);
    customFilters.forEach((filter) => filter.onRemove());
    onConnectorChange?.(DEFAULT_FILTER_CONNECTOR);
  };
  const clearSorting = () => onSortingChange?.([]);

  const hasFilters = filters.length + customFilters.length > 0;
  const hasSorting = sortingEnabled && sorting.length > 0;
  const showSorting =
    hasSorting || (sortingEnabled && sortColumnOptions.length > 0);

  useEffect(() => {
    const bar = barRef.current;
    const rows = bar?.querySelector<HTMLElement>(`.${classNames.toolbarRows}`);
    if (!bar || !rows) return undefined;
    const groups = [
      ...bar.querySelectorAll<HTMLElement>(`.${classNames.toolbarGroup}`),
    ];

    if (
      filters.length +
        customFilters.length +
        (showSorting ? sorting.length : 0) ===
      0
    ) {
      rows.removeAttribute('data-wrapped');
      groups.forEach(markOverflow);
      return undefined;
    }
    const sections = Array.from(rows.children).filter(
      (element) => !element.classList.contains(classNames.toolbarDivider),
    );

    const publish = () => {
      const wrapped =
        sections.length === 2 &&
        sections[1].getBoundingClientRect().top >=
          sections[0].getBoundingClientRect().bottom;
      rows.toggleAttribute('data-wrapped', wrapped);
      groups.forEach(markOverflow);
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    // Chip widths can change without resizing the bar.
    groups.forEach((group) => {
      observer.observe(group);
      Array.from(group.children).forEach((child) => observer.observe(child));
    });

    const onScroll = (event: Event) => {
      if (event.currentTarget instanceof HTMLElement)
        markOverflow(event.currentTarget);
    };
    groups.forEach((group) => group.addEventListener('scroll', onScroll));

    return () => {
      observer.disconnect();
      groups.forEach((group) => group.removeEventListener('scroll', onScroll));
    };
  }, [filters.length, customFilters.length, sorting.length, showSorting]);

  const filterMenuItems = (
    <>
      {customFilterOptions.map((option) => (
        <Menu.Item
          key={option.id}
          onClick={() => {
            option.onAdd();
            closeMenus();
          }}
        >
          <Text size="xs">{option.label}</Text>
        </Menu.Item>
      ))}
      {canAddFilter &&
        columnOptions.map((option) => (
          <Menu.Item key={option.value} onClick={() => addFilter(option.value)}>
            <Text size="xs">{option.label}</Text>
          </Menu.Item>
        ))}
    </>
  );

  const sortMenuItems = unsortedColumnOptions.map((option) => (
    <Menu.Item key={option.value} onClick={() => addSort(option.value)}>
      <Text size="xs">{option.label}</Text>
    </Menu.Item>
  ));

  const filterAddMenu = (
    <Menu
      opened={openMenu === 'filter'}
      onChange={(opened) => setOpenMenu(opened ? 'filter' : null)}
      position="bottom-start"
      offset={4}
    >
      <Menu.Target>
        {hasFilters ? (
          <Tooltip label="Add filter" openDelay={400}>
            <ActionIcon
              aria-label="Add filter"
              variant="subtle"
              color="gray"
              size={30}
              flex="0 0 auto"
            >
              <IconPlus size={16} />
            </ActionIcon>
          </Tooltip>
        ) : (
          <Button
            variant="subtle"
            color="gray"
            c="var(--mantine-color-text)"
            fw={400}
            size="xs"
            leftSection={<IconPlus size={16} stroke={2} />}
            disabled={!canAddFilter && customFilterOptions.length === 0}
          >
            Filter
          </Button>
        )}
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Filter by</Menu.Label>
        {filterMenuItems}
      </Menu.Dropdown>
    </Menu>
  );

  const sortAddMenu = (
    <Menu
      opened={openMenu === 'sort'}
      onChange={(opened) => setOpenMenu(opened ? 'sort' : null)}
      position="bottom-start"
      offset={4}
    >
      <Menu.Target>
        {hasSorting ? (
          <Tooltip label="Add sort" openDelay={400}>
            <ActionIcon
              aria-label="Add sort"
              variant="subtle"
              color="gray"
              size={30}
              flex="0 0 auto"
            >
              <IconPlus size={16} />
            </ActionIcon>
          </Tooltip>
        ) : (
          <Button
            variant="subtle"
            color="gray"
            c="var(--mantine-color-text)"
            fw={400}
            size="xs"
            leftSection={<IconPlus size={16} stroke={2} />}
            disabled={!canAddSort}
          >
            Sort
          </Button>
        )}
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Sort by</Menu.Label>
        {sortMenuItems}
      </Menu.Dropdown>
    </Menu>
  );

  return (
    <Box ref={barRef} className={classNames.filterBar}>
      <Box className={classNames.toolbarRows}>
        <Group
          gap="xs"
          wrap="nowrap"
          className={classNames.toolbarGroup}
          data-kind="filter"
          aria-label="Filters"
          role="group"
        >
          <Box
            className={classNames.toolbarGroupIcon}
            data-active={hasFilters || undefined}
            aria-hidden
          >
            {hasFilters ? (
              <IconFilterFilled size={14} />
            ) : (
              <IconFilter size={14} stroke={1.5} />
            )}
          </Box>
          {customFilters.map((customFilter) =>
            customFilter.render ? (
              <Box key={customFilter.id}>{customFilter.render()}</Box>
            ) : (
              <Badge
                key={customFilter.id}
                variant="light"
                size="lg"
                pr={3}
                rightSection={
                  <ActionIcon
                    aria-label="Remove filter"
                    size="xs"
                    variant="subtle"
                    color="gray"
                    onClick={(e) => {
                      e.stopPropagation();
                      customFilter.onRemove();
                    }}
                  >
                    <IconX size={12} />
                  </ActionIcon>
                }
              >
                {customFilter.onClick ? (
                  <UnstyledButton
                    onClick={customFilter.onClick}
                    fz="inherit"
                    fw="inherit"
                  >
                    {customFilter.label}
                  </UnstyledButton>
                ) : (
                  customFilter.label
                )}
              </Badge>
            ),
          )}
          {filters.map((filter, index) => (
            <Fragment key={filter.id}>
              {index > 0 && onConnectorChange && (
                <FilterConnectorToggle
                  connector={connector}
                  onChange={onConnectorChange}
                />
              )}
              <FilterRow
                filter={filter}
                columnOptions={columnOptions}
                updateFilter={updateFilter}
                removeFilter={removeFilter}
                filterableColumns={filterableColumns}
                chip={filters.length > 1 ? filterChip(index) : undefined}
              />
            </Fragment>
          ))}
          <ActionIcon.Group aria-label="Filter actions" flex="0 0 auto">
            {(!hasFilters || canAddFilter || customFilterOptions.length > 0) &&
              filterAddMenu}
            {hasFilters && (
              <Tooltip label="Clear filters" openDelay={400}>
                <ActionIcon
                  aria-label="Clear filters"
                  variant="subtle"
                  color="gray"
                  size={30}
                  flex="0 0 auto"
                  onClick={clearFilters}
                >
                  <IconEraser size={16} />
                </ActionIcon>
              </Tooltip>
            )}
          </ActionIcon.Group>
        </Group>
        {showSorting && (
          <Box className={classNames.toolbarDivider} aria-hidden />
        )}
        {showSorting && (
          <Group
            gap="xs"
            wrap="nowrap"
            className={classNames.toolbarGroup}
            data-kind="sort"
            aria-label="Sorting"
            role="group"
          >
            <Box
              className={classNames.toolbarGroupIcon}
              data-active={hasSorting || undefined}
              aria-hidden
            >
              <IconArrowsSort size={14} stroke={1.5} />
            </Box>
            {sorting.map((sort, index) => (
              <SortRow
                key={sort.id}
                sort={sort}
                columnOptions={sortColumnOptions.filter(
                  (option) =>
                    option.value === sort.id ||
                    !sorting.some((entry) => entry.id === option.value),
                )}
                updateSort={updateSort}
                removeSort={removeSort}
                chip={sorting.length > 1 ? sortChip(index) : undefined}
              />
            ))}
            <ActionIcon.Group aria-label="Sort actions" flex="0 0 auto">
              {(!hasSorting || canAddSort) && sortAddMenu}
              {hasSorting && (
                <Tooltip label="Clear sorting" openDelay={400}>
                  <ActionIcon
                    aria-label="Clear sorting"
                    variant="subtle"
                    color="gray"
                    size={30}
                    flex="0 0 auto"
                    onClick={clearSorting}
                  >
                    <IconEraser size={16} />
                  </ActionIcon>
                </Tooltip>
              )}
            </ActionIcon.Group>
          </Group>
        )}
      </Box>
    </Box>
  );
}
