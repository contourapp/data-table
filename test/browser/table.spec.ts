import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('table', { name: 'invoices' })).toBeVisible();
});

test('edits independent filters and preserves both values', async ({
  page,
}) => {
  await page
    .getByRole('button', { name: 'Filter by Owner', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  await page
    .getByRole('button', { name: 'Filter by Counterparty', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  await page
    .getByRole('textbox', { name: 'Owner filter value' })
    .fill('Delgado');
  await page
    .getByRole('textbox', { name: 'Counterparty filter value' })
    .fill('Mission');
  await expect(
    page.getByText('1 of 7 invoices', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'Owner filter value' }),
  ).toHaveValue('Delgado');
  await expect(
    page.getByRole('textbox', { name: 'Counterparty filter value' }),
  ).toHaveValue('Mission');
  expect(new URL(page.url()).search).toBe('');
  await page.reload();
  await expect(
    page.getByRole('textbox', { name: 'Owner filter value' }),
  ).toHaveCount(0);
  await expect(
    page.getByText('7 of 7 invoices', { exact: true }),
  ).toBeVisible();
});

test('sorts with keyboard and exposes a native row link', async ({ page }) => {
  const sort = page.getByRole('button', {
    name: 'Amount, sort',
    exact: true,
  });
  await sort.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('columnheader', { name: /Amount/ }),
  ).toHaveAttribute('aria-sort', 'other');
  await expect(
    page.getByRole('button', {
      name: 'Status, ascending, priority 1',
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: 'Amount, descending, priority 2',
      exact: true,
    }),
  ).toBeVisible();
  const link = page.getByRole('link', { name: 'Open 3', exact: true });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/navigate\(\/invoices\/3\)/)).toBeVisible();
});

test('cancelled chip drags do not reorder, accepted drops do', async ({
  page,
}) => {
  await addFilter(page, 'Owner');
  await addFilter(page, 'Counterparty');
  const chips = page.locator('[data-kind="filter"] .cdt-chip');
  const start = await chips.nth(0).boundingBox();
  const end = await chips.nth(1).boundingBox();
  if (!start || !end) throw new Error('Expected visible chips');
  await page.mouse.move(start.x + 6, start.y + 3);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + 3, { steps: 10 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(
    page.getByRole('combobox', { name: 'Filter column' }).first(),
  ).toHaveValue('Owner');
  await page.mouse.move(start.x + 6, start.y + 3);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + 3, { steps: 10 });
  await page.mouse.up();
  await expect(
    page.getByRole('combobox', { name: 'Filter column' }).first(),
  ).toHaveValue('Counterparty');
});

test('virtualizes a loaded dataset and measures expanded detail panels', async ({
  page,
}) => {
  await page.getByRole('checkbox', { name: 'Virtualize 1,000 rows' }).check();
  const table = page.getByRole('table', { name: 'invoices' });
  await expect(table).toHaveAttribute('aria-rowcount', '1001');
  expect(await table.getByRole('row').count()).toBeLessThan(80);
  const first = table.getByRole('button', { name: /^Toggle row / }).first();
  await first.click();
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/^Details for INV-/)).toBeVisible();
  const metrics = await page
    .locator('.cdt-virtual-row')
    .evaluateAll((elements) =>
      elements.slice(0, 2).map((element) => ({
        top: element.getBoundingClientRect().top,
        bottom: element.getBoundingClientRect().bottom,
      })),
    );
  expect(metrics[1].top).toBeGreaterThanOrEqual(metrics[0].bottom - 1);
  await table.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(table.locator('[aria-rowindex="1002"]')).toBeVisible();
});

test('keeps the mobile toolbar and table within their layout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addFilter(page, 'Owner');
  await addFilter(page, 'Counterparty');
  const sizes = await page.evaluate(() => {
    const layout = document
      .querySelector('.cdt-layout')!
      .getBoundingClientRect();
    const table = document
      .querySelector('.cdt-container')!
      .getBoundingClientRect();
    return {
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      layoutBottom: layout.bottom,
      tableBottom: table.bottom,
    };
  });
  expect(sizes.document).toBeLessThanOrEqual(sizes.viewport);
  expect(sizes.tableBottom).toBeLessThanOrEqual(sizes.layoutBottom + 1);
});

async function addFilter(page: Page, name: string) {
  await page
    .getByRole('button', { name: `Filter by ${name}`, exact: true })
    .focus();
  await page.keyboard.press('Enter');
}

test('uses matching idle indicator colors and centered operators', async ({
  page,
}) => {
  await page.getByRole('columnheader', { name: /Invoice/ }).hover();
  const styles = await page
    .getByRole('columnheader', { name: /Invoice/ })
    .evaluate((header) => {
      const sort = getComputedStyle(
        header.querySelector('.cdt-sort-indicator')!,
      );
      const filter = getComputedStyle(
        header.querySelector('.cdt-column-filter')!,
      );
      return {
        sortColor: sort.color,
        filterColor: filter.color,
        sortOpacity: sort.opacity,
        filterOpacity: filter.opacity,
      };
    });
  expect(styles.sortColor).toBe(styles.filterColor);
  expect(styles.sortOpacity).toBe(styles.filterOpacity);
  await addFilter(page, 'Amount');
  await expect(
    page.getByRole('combobox', { name: 'Filter operator' }),
  ).toHaveCSS('text-align', 'center');
});

test('centers the empty state in the space below the header', async ({
  page,
}) => {
  await addFilter(page, 'Amount');
  await page.getByRole('textbox', { name: 'Amount filter value' }).fill('1');
  const status = page.getByRole('status');
  await expect(status).toContainText('No invoices to display');
  await expect(status).toContainText('Try changing or clearing your filters.');
  const body = await page.locator('.cdt-empty-body').boundingBox();
  const message = await status.boundingBox();
  if (!body || !message) throw new Error('Expected a visible empty state');
  expect(
    Math.abs(message.x + message.width / 2 - (body.x + body.width / 2)),
  ).toBeLessThan(2);
  expect(
    Math.abs(message.y + message.height / 2 - (body.y + body.height / 2)),
  ).toBeLessThan(2);
});

test('stacks header sorts, preserves them at the limit, and clears one criterion', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Amount, sort', exact: true }).click();
  await page
    .getByRole('button', { name: 'Counterparty, sort', exact: true })
    .click();
  const sortColumns = page.getByRole('combobox', {
    name: 'Sort column',
    exact: true,
  });
  await expect(sortColumns).toHaveCount(3);
  await expect(sortColumns.nth(0)).toHaveValue('Status');
  await expect(sortColumns.nth(1)).toHaveValue('Amount');
  await expect(sortColumns.nth(2)).toHaveValue('Counterparty');
  await expect(
    page.getByRole('button', { name: 'Owner, sort', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('button', {
      name: 'Amount, descending, priority 2',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('button', {
      name: 'Amount, ascending, priority 2',
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Clear sort', exact: true })
    .nth(1)
    .click();
  await expect(sortColumns).toHaveCount(2);
  await expect(sortColumns.nth(0)).toHaveValue('Status');
  await expect(sortColumns.nth(1)).toHaveValue('Counterparty');
  await expect(
    page.getByRole('button', { name: 'Owner, sort', exact: true }),
  ).toBeEnabled();
  expect(new URL(page.url()).search).toBe('');
  await page.reload();
  await expect(sortColumns).toHaveCount(1);
  await expect(sortColumns.nth(0)).toHaveValue('Status');
});

for (const virtual of [false, true]) {
  test(`keeps header and row backgrounds aligned during horizontal scrolling (virtual=${virtual})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    if (virtual)
      await page
        .getByRole('checkbox', { name: 'Virtualize 1,000 rows' })
        .check();
    const table = page.getByRole('table', { name: 'invoices' });
    await table.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
    });
    await expect(
      page.getByRole('columnheader', { name: 'Open', exact: true }),
    ).toBeInViewport();
    const widths = await table.evaluate((element) => {
      const header = element
        .querySelector('.cdt-header-row')!
        .getBoundingClientRect();
      const row = element
        .querySelector('.cdt-body-row')!
        .getBoundingClientRect();
      const lastHeader = element
        .querySelector('.cdt-header-row > :last-child')!
        .getBoundingClientRect();
      return {
        header: header.width,
        row: row.width,
        right: header.right,
        lastRight: lastHeader.right,
      };
    });
    expect(Math.abs(widths.header - widths.row)).toBeLessThan(1);
    expect(widths.lastRight).toBeLessThanOrEqual(widths.right);
  });
}

test('preserves keyboard focus when changing a filter operator', async ({
  page,
}) => {
  await addFilter(page, 'Owner');
  const operator = page.getByRole('combobox', { name: 'Filter operator' });
  await operator.focus();
  await page.keyboard.press('ArrowDown');
  await page
    .getByRole('option', { name: 'does not contain', exact: true })
    .click();
  await expect(operator).toHaveValue('does not contain');
  await expect(operator).toBeFocused();
});

test('does not replace another sorting criterion through a chip', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Amount, sort', exact: true }).click();
  const columns = page.getByRole('combobox', { name: 'Sort column' });
  await columns.first().click();
  await expect(
    page.getByRole('option', { name: 'Amount', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('option', { name: 'Owner', exact: true }).click();
  await expect(columns).toHaveCount(2);
  await expect(columns.first()).toHaveValue('Owner');
  await expect(columns.nth(1)).toHaveValue('Amount');
});

test('keeps the empty state centered after horizontal scrolling on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addFilter(page, 'Amount');
  const table = page.getByRole('table', { name: 'invoices' });
  await table.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await page.getByRole('textbox', { name: 'Amount filter value' }).fill('1');
  const status = page.getByRole('status');
  await expect(status).toContainText('No invoices to display');
  const bounds = await table.boundingBox();
  const message = await status.boundingBox();
  if (!bounds || !message)
    throw new Error('Expected visible table and empty state');
  expect(
    Math.abs(message.x + message.width / 2 - (bounds.x + bounds.width / 2)),
  ).toBeLessThan(2);
});

test('hides the vertical scrollbar while preserving scrolling', async ({
  page,
}) => {
  await page.getByRole('checkbox', { name: 'Virtualize 1,000 rows' }).check();
  const table = page.getByRole('table');
  await expect(table.locator('.cdt-virtual-row').first()).toBeVisible();
  expect(
    await table.evaluate(
      (element) => getComputedStyle(element, '::-webkit-scrollbar').width,
    ),
  ).toBe('0px');
  await table.hover();
  await page.mouse.wheel(0, 600);
  await expect
    .poll(() => table.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
});

test('prefetches and appends without shifting existing rows or duplicating requests', async ({
  page,
}) => {
  await page.goto('/test.html');
  const table = page.getByRole('table', { name: 'items' });
  await expect(page.getByText('30 loaded; 0 requests')).toBeVisible();
  await table.evaluate((element) => {
    element.scrollTop = element.scrollHeight - element.clientHeight - 450;
  });
  await expect(table).toHaveAttribute('aria-busy', 'true');
  const anchor = table.getByRole('cell', { name: 'Parent 12', exact: true });
  const before = await anchor.boundingBox();
  const scrollBefore = await table.evaluate((element) => element.scrollTop);
  expect(
    await table.evaluate(
      (element) =>
        element.scrollHeight - element.clientHeight - element.scrollTop,
    ),
  ).toBeGreaterThan(300);
  await expect(
    page.getByRole('progressbar', { name: 'Loading more rows' }),
  ).toBeInViewport();
  await expect(page.getByText('60 loaded; 1 requests')).toBeVisible();
  const after = await anchor.boundingBox();
  expect(after?.y).toBe(before?.y);
  expect(await table.evaluate((element) => element.scrollTop)).toBe(
    scrollBefore,
  );
  await table.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(page.getByText('90 loaded; 2 requests')).toBeVisible();
  await table.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(
    table.getByRole('cell', { name: 'Parent 89', exact: true }),
  ).toBeVisible();
  await expect(table).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByText('90 loaded; 2 requests')).toBeVisible();
});

test('expands nested rows without moving the parent or leaving gaps', async ({
  page,
}) => {
  await page.goto('/test.html');
  const table = page.getByRole('table', { name: 'items' });
  const parent = table.getByRole('cell', { name: 'Parent 3', exact: true });
  const before = await parent.boundingBox();
  const toggle = table.getByRole('button', {
    name: 'Toggle row 3',
    exact: true,
  });
  const toggleAndCheck = async (expanded: boolean) => {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', String(expanded));
    await expect(
      table.getByRole('cell', { name: 'Child 3.0', exact: true }),
    ).toHaveCount(expanded ? 1 : 0);
    expect((await parent.boundingBox())?.y).toBe(before?.y);
    const gaps = await table
      .locator('.cdt-virtual-row')
      .evaluateAll((elements) =>
        elements
          .slice(1)
          .map(
            (element, index) =>
              element.getBoundingClientRect().top -
              elements[index].getBoundingClientRect().bottom,
          ),
      );
    expect(gaps.every((gap) => Math.abs(gap) <= 1)).toBe(true);
    expect(await table.evaluate((element) => element.scrollTop)).toBe(0);
  };
  await toggleAndCheck(true);
  await toggleAndCheck(false);
  await toggleAndCheck(true);
});

test('adds from the inline toolbar action and clears filters', async ({
  page,
}) => {
  const add = page.getByRole('button', {
    name: 'Filter',
    exact: true,
  });
  await add.focus();
  await page.keyboard.press('Enter');
  await page
    .getByRole('menuitem', { name: 'Owner', exact: true })
    .first()
    .click();
  await page
    .getByRole('textbox', { name: 'Owner filter value' })
    .fill('Delgado');
  await expect(
    page.getByText('2 of 7 invoices', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Clear filters', exact: true })
    .click();
  await expect(
    page.getByText('7 of 7 invoices', { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: 'Filters', exact: true })
      .getByRole('combobox', { name: 'Filter column', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('combobox', { name: 'Sort column', exact: true }),
  ).toHaveValue('Status');
});

test('adds and clears filters and sorting independently within each group', async ({
  page,
}) => {
  await addFilter(page, 'Owner');
  await page
    .getByRole('textbox', { name: 'Owner filter value' })
    .fill('Delgado');
  await expect(
    page.getByText('2 of 7 invoices', { exact: true }),
  ).toBeVisible();
  const filters = page.getByRole('group', { name: 'Filters', exact: true });
  const sorts = page.getByRole('group', { name: 'Sorting', exact: true });
  await filters
    .getByRole('button', { name: 'Add filter', exact: true })
    .hover();
  await expect(page.getByRole('tooltip')).toHaveText('Add filter');
  await filters
    .getByRole('button', { name: 'Add filter', exact: true })
    .click();
  await expect(page.getByText('Filter by', { exact: true })).toBeVisible();
  await expect(page.getByText('Sort by', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await sorts.getByRole('button', { name: 'Add sort', exact: true }).click();
  await expect(page.getByText('Sort by', { exact: true })).toBeVisible();
  await expect(page.getByText('Filter by', { exact: true })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Amount', exact: true }).click();
  await expect(
    sorts.getByRole('combobox', { name: 'Sort column', exact: true }),
  ).toHaveCount(2);
  const clear = filters.getByRole('button', {
    name: 'Clear filters',
    exact: true,
  });
  await clear.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Clear filters');
  await sorts
    .getByRole('button', { name: 'Clear sorting', exact: true })
    .click();
  await expect(
    page
      .getByRole('group', { name: 'Sorting', exact: true })
      .getByRole('combobox', { name: 'Sort column', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('textbox', { name: 'Owner filter value' }),
  ).toHaveValue('Delgado');
  await page.getByRole('button', { name: 'Amount, sort', exact: true }).click();
  await clear.click();
  await expect(
    page
      .getByRole('group', { name: 'Filters', exact: true })
      .getByRole('combobox', { name: 'Filter column', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('combobox', { name: 'Sort column', exact: true }),
  ).toHaveValue('Amount');
  await expect(
    page.getByText('7 of 7 invoices', { exact: true }),
  ).toBeVisible();
});

test('keeps the divider after clearing a wrapped toolbar', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page
    .getByRole('menuitem', { name: 'Counterparty', exact: true })
    .click();
  await expect(page.locator('.cdt-toolbar-rows')).toHaveAttribute(
    'data-wrapped',
  );
  await page
    .getByRole('button', { name: 'Clear filters', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Clear sorting', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Filter', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sort', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.cdt-toolbar-divider')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.cdt-toolbar-divider')).toBeVisible();
});

test('releases pointer expansion highlight while preserving keyboard focus', async ({
  page,
}) => {
  await page.goto('/test.html');
  const toggle = page.getByRole('button', {
    name: 'Toggle row 3',
    exact: true,
  });
  const row = page.locator('.cdt-body-row').filter({ has: toggle });
  await page.mouse.move(0, 0);
  const background = await row.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.mouse.move(0, 0);
  await expect(toggle).toBeFocused();
  await expect(row).toHaveCSS('background-color', background);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(toggle).toBeFocused();
  await expect(row).not.toHaveCSS('background-color', background);
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

for (const [groupName, label, column] of [
  ['Filters', 'Filter', 'Owner'],
  ['Sorting', 'Sort', 'Amount'],
]) {
  test(`shows a gray indicator and labelled plus button for empty ${groupName}`, async ({
    page,
  }) => {
    await page
      .getByRole('button', { name: 'Clear sorting', exact: true })
      .click();
    const indicators = page.locator('.cdt-toolbar-group-icon');
    const idleColor = await indicators
      .first()
      .evaluate((element) => getComputedStyle(element).color);
    const group = page.getByRole('group', { name: groupName, exact: true });
    const indicator = group.locator('.cdt-toolbar-group-icon');
    const add = group.getByRole('button', { name: label, exact: true });
    await expect(indicator).toHaveCSS('color', idleColor);
    await expect(indicator).not.toHaveAttribute('data-active');
    await expect(add.locator('.tabler-icon-plus')).toBeVisible();
    await expect(
      add.locator('.tabler-icon-filter-filled, .tabler-icon-arrows-sort'),
    ).toHaveCount(0);
    await expect(
      group.getByRole('button', {
        name: `Clear ${groupName.toLowerCase()}`,
        exact: true,
      }),
    ).toHaveCount(0);
    await add.click();
    await page.getByRole('menuitem', { name: column, exact: true }).click();
    await expect(add).toHaveCount(0);
    await expect(
      group.getByRole('button', {
        name: `Add ${label.toLowerCase()}`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      group.getByRole('button', {
        name: `Clear ${groupName.toLowerCase()}`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(indicator).toHaveAttribute('data-active');
    await expect(indicator).not.toHaveCSS('color', idleColor);
  });
}
