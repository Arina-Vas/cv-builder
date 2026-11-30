# DataTable

Shared table for every list page in Figma: Users, User CVs, CVs, Skills, Languages, Departments,
Positions, Projects and CV Projects. It only shows the rows it gets: search, sorting and paging
are done on the backend, the page passes the result and the callbacks.
Paging is a separate component under the table: [`Pagination`](../pagination/README.md).
Live examples, Light and Dark: Storybook → **Shared/DataTable** (states, scroll, pagination)
and **Shared/DataTable/Figma** (one story per Figma frame).

The table's own texts (Retry, hidden labels) come from `common.table` in `messages/en.json`, so it
needs `NextIntlClientProvider` above it: the root layout mounts it in the app,
`.storybook/preview.tsx` in Storybook. Texts the page passes (`caption`, `emptyMessage`, `error`,
column headers, action labels) are translated by the page with its own keys; the English strings in
the examples below stand in for them.

```tsx
import { DataTable, type Column } from '@/shared/components/table';
```

## Props

```tsx
<DataTable<UserRow>
  columns={columns}
  rows={data.items}
  getRowId={(user) => user.id}
  caption="Employees"
  emptyMessage="No users found"
  sort={sort}
  onSortChange={setSort}
  rowActions={(user) => [{ label: 'View', onSelect: openUser }]}
  getRowLabel={(user) => `${user.firstName} ${user.lastName}`}
  isLoading={!data && loading}
  isRefreshing={!!data && loading}
  error={error && 'Failed to load users'}
  onRetry={refetch}
/>
```

| Prop               | Type                      | What it does                                                                    |
| ------------------ | ------------------------- | ------------------------------------------------------------------------------- |
| `columns`          | `Column<T>[]`             | columns, see below                                                              |
| `rows`             | `T[]`                     | rows from the backend, already sorted                                           |
| `getRowId`         | `(row) => string`         | React key of the row                                                            |
| `caption`          | `string`                  | table name for screen readers (hidden)                                          |
| `emptyMessage`     | `string`                  | text when `rows` is empty, e.g. `No users found`                                |
| `sort`             | `SortState`               | current sort: `{ field, order: 'ASC' \| 'DESC' }`                               |
| `onSortChange`     | `(sort) => void`          | header click; without it, or while `rows` is empty, no column is sortable       |
| `rowActions`       | `(row) => RowAction<T>[]` | ⋮ menu in the last column                                                       |
| `onRowClick`       | `(row) => void`           | › arrow in the last column (Employee on Users)                                  |
| `getRowLabel`      | `(row) => string`         | row name in `Actions for …` / `Open …`; default `common.table.row` (`row {id}`) |
| `renderRowDetails` | `(row) => ReactNode`      | extra full-width row under the row, e.g. description                            |
| `isLoading`        | `boolean`                 | no rows yet (first load): skeleton                                              |
| `isRefreshing`     | `boolean`                 | page / sort / search changed: old rows dimmed and inert                         |
| `error`            | `string`                  | request failed: message + Retry                                                 |
| `onRetry`          | `() => void`              | Retry: repeat the same request                                                  |
| `scrollResetKey`   | `string \| number`        | on change the table scrolls to its first row                                    |

## Columns

```tsx
const columns: Column<UserRow>[] = [
  {
    key: 'avatar',
    header: 'Avatar',
    hideHeader: true,
    width: '72px',
    render: (user) => <Avatar fallback={user.firstName} src={user.avatarUrl} size="md" />,
  },
  { key: 'firstName', header: 'First Name', sortable: true, render: (user) => user.firstName },
];
```

- `key` is the React key and the sort field sent in `onSortChange`: use the backend's
  `*SortField` enum value so the page passes it on as is.
- `render` returns any node: text, `Avatar`, `Chip`s, a formatted date.
- `sortable` shows the arrow and makes the header a button. It only works together with `onSortChange`
  and while there are rows: an empty table (no data, no search results, an error, the first load)
  shows plain headers, so a click cannot send a request for a list that has nothing to sort. The
  sort stays in the URL and comes back with the rows.
- `hideHeader` keeps `header` for screen readers only (`visuallyHidden`), the cell looks empty: a column
  without a visible title in Figma (Avatar). Don't pass `header: ''`: the column then has no name at all.
  Not for a `sortable` column, whose header is the sort button.
- `width` goes to the `<th>` style. The table has `table-layout: fixed`: widths come from the head,
  not from the cells, so they stay the same on every page and with any data. Columns without
  `width` share what is left equally; set it for short values (dates `140px`, ISO code `120px`)
  and for long ones (Users: Email `25%`, Position `20%`). The actions column is the button plus the
  cell's side padding (72px).
- `hideOnTablet` hides the column (header and cells) below 1024px, see [Tablet](#tablet).

## Tablet

Below 1024px (the same breakpoint as `SIDEBAR_OVERLAY_QUERY`) the table shows the columns of the
Figma `768w` frames: a column with `hideOnTablet: true` gets the `hideOnTablet` class on its `<th>`
and every `<td>`, and a media query in `DataTable.module.css` sets `display: none`. The table then
fits the page, so there is no horizontal scroll: the wrapper keeps `overflow: visible` and the
sticky header keeps working (`overflow-x: auto` on the wrapper would make it the scroll container
and the header would stop sticking to the page).

| Page          | Hidden on tablet |
| ------------- | ---------------- |
| Users         | Email, Position  |
| Projects      | Domain           |
| CV → Projects | Domain           |

- CSS hides the columns, so they do not flash after hydration.
- `colSpan` of the skeleton, message and details rows counts only the visible columns. CSS cannot change
  `colSpan`, so `DataTable` gets the width from `useMediaQuery(TABLET_QUERY)`. A `colSpan` that also
  counts the hidden columns adds an empty column on the right: `table-layout: fixed` gives it a share
  of the width, and the header and rows end before the edge of the table.
- `TABLET_QUERY` (`DataTable.constants.ts`) and the media query in `DataTable.module.css` must stay the
  same. The server does not know the width and renders the desktop `colSpan`, so on tablet a
  server-rendered table corrects it right after hydration.
- The query is on the viewport, not on the table: a story shows it only with a narrow Storybook
  viewport, not inside a 768px `div`.
- A hidden sortable column cannot be sorted on tablet. If the current sort is on it, the order
  stays and the sort arrow is just not visible.
- `display: none` also removes the column from the accessibility tree, so a screen reader on tablet
  hears the same columns the user sees.
- Give a percentage `width` only to columns hidden on tablet. If every column left on tablet has a
  `width` and together they are narrower than the table, `table-layout: fixed` hands the rest to
  all of them, the 72px avatar and actions columns too. A column without `width` takes it instead.

## Long values

A cell shows its value on one line: a value longer than the column (an email, a long name) is cut
with `…`. When `render` returns a string, the cell gets it as `title`, so the full value shows on
hover; a column that renders a node (a chip, a link) passes its own `title` (`Chip` already does).
Rows keep one height and the page never scrolls sideways.

- The actions cell is not cut: `overflow: hidden` would cut the button's focus ring.
- Row details (`renderRowDetails`) are a paragraph: wrapped with `overflow-wrap: anywhere`, not cut.
- The wiki has no truncation rule: cutting is a design choice, made so long values do not break
  inside words.

## Row actions

The last column is one of:

- `rowActions`: ⋮ button with a menu (`RowActionsMenu`, Radix DropdownMenu). Only one menu is open
  at a time; it closes on outside click, action select, Escape and scroll.
- `onRowClick`: › button that opens the row.

Menu items are locked by the action gate (unverified email, `shared/lib/action-gate`): `aria-disabled`,
and selecting one shows a toast instead of `onSelect`. Not Radix `disabled`, which skips the item without
saying why. Mark an action that changes nothing with `ungated: true`
(`{ label: 'View', onSelect: openUser, ungated: true }`).

If both are passed, the menu wins. The buttons are named from `getRowLabel`, so pass it:
`Actions for Christopher Nolan` reads better than `Actions for row 2`.

## Row details

`renderRowDetails` adds a full-width row right under the row (CVs, Projects, CV Projects:
the description). The two rows share one bottom line and the hover background.
`null`, `undefined` or `''` → no details row.

## States

| State      | When            | What is shown                               |
| ---------- | --------------- | ------------------------------------------- |
| loading    | `isLoading`     | 5 skeleton rows, `aria-busy` on the table   |
| error      | `error`         | message + Retry (`onRetry`), `role="alert"` |
| empty      | `rows` is empty | `emptyMessage`, headers without sort        |
| rows       | otherwise       | the rows                                    |
| refreshing | `isRefreshing`  | the old rows at half opacity, `inert`       |

The order is the same as in the table: `isLoading` beats `error`, `error` beats empty.
"No data" and "no search results" are both `emptyMessage`: the page picks the text
(`You have no CVs yet` / `No CVs found`).

## Loading: first load vs next page

A skeleton on every page change would shrink the table (10 rows ≈ 730px, skeleton ≈ 280px),
the pagination would jump up under the cursor and back. So:

- `isLoading` — there are no rows yet: skeleton.
- `isRefreshing` — rows are shown and a new page / sort / search is loading: the old rows stay,
  dimmed and `inert` (a stale row cannot be opened or edited), the height does not change.

With Apollo: `loading && !data` → `isLoading`; `loading` while `previousData` is shown → `isRefreshing`.

## Scroll to the first row

The user scrolls down, clicks the next page in `Pagination` → the table should start from the top.
Pass `scrollResetKey={page}`: when it changes, the table scrolls its top
(the sticky header + first row) into view, smoothly or at once with `prefers-reduced-motion`.
It waits for the response (new `rows` or a new `error`): while the page loads the user stays
at the pagination and sees the dimmed rows; a cached page scrolls at once. Not on the first render.

## Accessibility

Names below are the English texts; the keys are in `common.table`.

- `<caption>` (hidden) names the table; headers have `scope="col"`.
- Sortable headers (while there are rows) are buttons with `aria-sort` (`ascending` / `descending` / `none`). These are
  ARIA tokens, not text: they are never translated, the screen reader announces them in its own
  language.
- The ⋮ and › buttons are named `Actions for …` / `Open …` (`rowActions` / `openRow`) from
  `getRowLabel`; the menu works with the keyboard and Escape, focus goes back to ⋮ on close.
  The hidden header of that column is `Actions` (`actions`).
- `aria-busy` while loading or refreshing; skeleton rows are `aria-hidden`.
- Errors are `role="alert"`; the button is `Retry` (`retry`, upper case comes from the Button CSS).
- A hidden `role="status"` region says `Loading rows` (`loadingRows`) while refreshing.

## Files

| Folder                  | What it is                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `data-table/`           | `DataTable`, its CSS, stories and Figma stories                                       |
| `sortable-header-cell/` | header cell with the sort button and arrow; takes a `className` (e.g. `hideOnTablet`) |
| `row-actions-menu/`     | ⋮ button and menu                                                                     |
| `table-skeleton/`       | skeleton rows                                                                         |
| `table-message/`        | empty / error row with Retry                                                          |
| `__fixtures__/`         | sample rows for the stories                                                           |
| `types.ts`              | `Column`, `RowAction`, `SortState`, `DataTableProps`                                  |
