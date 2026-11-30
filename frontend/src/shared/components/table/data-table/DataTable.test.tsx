import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { departments, type DepartmentRow } from '../__fixtures__/departments';
import type { Column, DataTableProps } from '../types';
import { DataTable } from './DataTable';
import { TABLET_QUERY } from './DataTable.constants';

const columns: Column<DepartmentRow>[] = [
  { key: 'name', header: 'Name', render: (row) => row.name, sortable: true },
];

function renderTable(props: Partial<DataTableProps<DepartmentRow>> = {}) {
  return renderWithProviders(
    <DataTable
      columns={columns}
      rows={departments.slice(0, 3)}
      getRowId={(row) => row.id}
      getRowLabel={(row) => row.name}
      caption="Departments"
      emptyMessage="No departments found"
      {...props}
    />,
  );
}

describe('DataTable', () => {
  it('renders a row per item', () => {
    renderTable();

    const table = screen.getByRole('table', { name: 'Departments' });
    // header row + 3 data rows
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(screen.getByRole('cell', { name: 'React' })).toBeInTheDocument();
  });

  it('gives a text cell its value as title, so a cut value can be read in full', () => {
    renderTable({
      columns: [...columns, { key: 'icon', header: 'Icon', render: () => <span>icon</span> }],
    });

    expect(screen.getByRole('cell', { name: 'React' })).toHaveAttribute('title', 'React');
    expect(screen.getAllByRole('cell', { name: 'icon' })[0]).not.toHaveAttribute('title');
  });

  it('keeps a hidden header for screen readers only', () => {
    renderTable({
      columns: [{ key: 'icon', header: 'Icon', hideHeader: true, render: () => null }, ...columns],
    });

    const header = screen.getByRole('columnheader', { name: 'Icon' });
    expect(within(header).getByText('Icon')).toHaveClass(/visuallyHidden/);
  });

  it('marks the table busy and hides rows while loading', () => {
    renderTable({ isLoading: true });

    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('cell', { name: 'React' })).not.toBeInTheDocument();
  });

  it('shows the empty message when there are no rows', () => {
    renderTable({ rows: [] });

    expect(screen.getByText('No departments found')).toBeInTheDocument();
  });

  it('shows the error with a working Retry button', async () => {
    const onRetry = vi.fn();
    const { user } = renderTable({ error: 'Failed to load departments', onRetry });

    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load departments');
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('sorts through the header when onSortChange is given', async () => {
    const onSortChange = vi.fn();
    const { user } = renderTable({ onSortChange });

    await user.click(screen.getByRole('button', { name: 'Name' }));

    expect(onSortChange).toHaveBeenCalledWith({ field: 'name', order: 'ASC' });
  });

  it('hides the sort button while there are no rows, so sorting sends no request', () => {
    const onSortChange = vi.fn();
    const { rerender } = renderTable({ rows: [], onSortChange });

    const header = screen.getByRole('columnheader', { name: 'Name' });
    expect(within(header).queryByRole('button')).not.toBeInTheDocument();
    expect(header).not.toHaveAttribute('aria-sort');

    rerender(
      <DataTable
        columns={columns}
        rows={departments.slice(0, 3)}
        getRowId={(row) => row.id}
        caption="Departments"
        emptyMessage="No departments found"
        onSortChange={onSortChange}
      />,
    );

    expect(screen.getByRole('button', { name: 'Name' })).toBeInTheDocument();
  });

  it('renders a plain header when sorting is not wired', () => {
    renderTable();

    expect(screen.queryByRole('button', { name: 'Name' })).not.toBeInTheDocument();
  });

  it('opens a row through the arrow button', async () => {
    const onRowClick = vi.fn();
    const { user } = renderTable({ onRowClick });

    await user.click(screen.getByRole('button', { name: 'Open Node' }));

    expect(onRowClick).toHaveBeenCalledWith(departments[1]);
  });

  it('renders an actions menu per row', () => {
    renderTable({ rowActions: () => [{ label: 'Delete', onSelect: vi.fn() }] });

    expect(screen.getByRole('button', { name: 'Actions for React' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Actions for/ })).toHaveLength(3);
  });

  // jsdom does not evaluate media queries: only the class is checked, display: none is CSS
  it('marks hideOnTablet columns in the header and every cell', () => {
    renderTable({
      onSortChange: vi.fn(),
      columns: [
        ...columns,
        { key: 'code', header: 'Code', render: (row) => `D-${row.id}`, hideOnTablet: true },
        {
          key: 'sortCode',
          header: 'Sort code',
          render: (row) => `S-${row.id}`,
          sortable: true,
          hideOnTablet: true,
        },
      ],
    });

    expect(screen.getByRole('columnheader', { name: 'Code' })).toHaveClass(/hideOnTablet/);
    expect(screen.getByRole('columnheader', { name: 'Sort code' })).toHaveClass(/hideOnTablet/);
    for (const id of ['1', '2', '3']) {
      expect(screen.getByRole('cell', { name: `D-${id}` })).toHaveClass(/hideOnTablet/);
      expect(screen.getByRole('cell', { name: `S-${id}` })).toHaveClass(/hideOnTablet/);
    }
  });

  it('leaves columns without hideOnTablet visible on tablet', () => {
    renderTable({ onSortChange: vi.fn() });

    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveClass(/hideOnTablet/);
    expect(screen.getByRole('cell', { name: 'React' })).not.toHaveAttribute('class');
  });

  it('renders row details only when there are some', () => {
    renderTable({ renderRowDetails: (row) => (row.id === '1' ? 'Main department' : null) });

    expect(screen.getByRole('cell', { name: 'Main department' })).toBeInTheDocument();
    // header + 3 rows + 1 details row
    expect(screen.getAllByRole('row')).toHaveLength(5);
  });

  // A colSpan wider than the visible columns adds an empty column to the table
  describe('colSpan of full-width rows', () => {
    const mockTablet = () =>
      vi.mocked(window.matchMedia).mockImplementation(
        (query) =>
          ({
            matches: query === TABLET_QUERY,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
          }) as unknown as MediaQueryList,
      );

    // 3 columns + actions; one column is hidden on tablet
    const props: Partial<DataTableProps<DepartmentRow>> = {
      columns: [
        ...columns,
        { key: 'code', header: 'Code', render: (row) => row.id, hideOnTablet: true },
        { key: 'note', header: 'Note', render: () => 'note' },
      ],
      rowActions: () => [{ label: 'Edit', onSelect: vi.fn() }],
    };

    const states: [string, Partial<DataTableProps<DepartmentRow>>][] = [
      ['details', { renderRowDetails: () => 'Details' }],
      ['skeleton', { isLoading: true }],
      ['empty message', { rows: [] }],
      ['error message', { error: 'Failed to load' }],
    ];

    const getColSpans = (container: HTMLElement) =>
      new Set(
        [...container.querySelectorAll('td[colspan]')].map((td) => td.getAttribute('colspan')),
      );

    it.each(states)('counts every column on desktop: %s', (_, state) => {
      const { container } = renderTable({ ...props, ...state });

      expect(getColSpans(container)).toEqual(new Set(['4']));
    });

    it.each(states)('leaves out hidden columns on tablet: %s', (_, state) => {
      mockTablet();
      const { container } = renderTable({ ...props, ...state });

      expect(getColSpans(container)).toEqual(new Set(['3']));
    });
  });
});
