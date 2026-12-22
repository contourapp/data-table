import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const entry = await import('@contourapp/data-table');
for (const name of [
  'DataTable',
  'TableFilters',
  'DataTableLayout',
  'useTableFilters',
  'useTableSorting',
  'matchesFilters',
  'createFilterPredicate',
])
  assert.equal(typeof entry[name], 'function', `${name} must be exported`);
assert.match(
  await readFile(require.resolve('@contourapp/data-table/styles.css'), 'utf8'),
  /\.cdt-container/,
);
const declarations = await readFile(
  new URL('../dist/index.d.ts', import.meta.url),
  'utf8',
);
assert.match(declarations, /DataTableProps/);
for (const file of [
  'DataTable.js',
  'TableFilters.js',
  'FilterRow.js',
  'hooks/useTableFilters.js',
  'hooks/useTableSorting.js',
]) {
  const code = await readFile(
    new URL(`../dist/${file}`, import.meta.url),
    'utf8',
  );
  assert.match(
    code,
    /react\/compiler-runtime/,
    `${file} must be compiled by React Compiler`,
  );
}
console.log(
  'Built entry point, declarations, stylesheet, and React Compiler output verified.',
);
