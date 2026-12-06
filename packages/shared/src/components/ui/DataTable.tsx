import type { MouseEvent, FocusEvent, ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';
import { formatNumber, interpolate } from '../../lib/format';
import { Button } from './Button';
import './ui.css';

export type DataTableAlign = 'start' | 'center' | 'end';

export type DataTableSortDirection = 'asc' | 'desc';

export interface DataTableSortState {
  key: string;
  direction: DataTableSortDirection;
}

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T, index: number) => ReactNode;
  width?: string;
  align?: DataTableAlign;
  /**
   * Figures: tabular, aligned to the inline end of an LTR run in both
   * locales, so units line up under units whatever the page direction.
   */
  numeric?: boolean;
  /**
   * Single line with an ellipsis and a tooltip (the default). Set false for
   * cells that hold a menu or wrap on purpose: their content is not clipped.
   */
  truncate?: boolean;
  /** How wide a truncated cell may grow before its ellipsis (28rem by default). */
  maxWidth?: string;
  sortable?: boolean;
}

export interface DataTablePagination {
  currentPage: number;
  lastPage: number;
  total?: number;
  onPageChange: (page: number) => void;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey?: (row: T, index: number) => string | number;
  loading?: boolean;
  emptyState?: ReactNode;
  sort?: DataTableSortState | null;
  onSortChange?: (nextSort: DataTableSortState) => void;
  pagination?: DataTablePagination | null;
  className?: string;
}

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const;
/** Skeleton bar widths, varied so the placeholder does not read as a grid. */
const SKELETON_WIDTHS = ['72%', '54%', '64%', '46%', '58%'] as const;

/**
 * A truncated cell shows its full text on hover or focus. Only set when the
 * text really is cut off, so short values get no redundant tooltip.
 */
function revealTruncated(event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) {
  const target = event.target instanceof HTMLElement ? event.target : null;
  const cell = target?.closest<HTMLElement>('.ui-datatable__cell-text');
  if (!cell) {
    return;
  }
  if (cell.scrollWidth > cell.clientWidth) {
    cell.title = cell.textContent?.trim() ?? '';
  } else if (cell.title) {
    cell.removeAttribute('title');
  }
}

function cellClass(align: DataTableAlign, numeric: boolean, truncate: boolean, base: string): string {
  return [
    base,
    `ui-datatable__cell--${numeric ? 'numeric' : align}`,
    truncate ? '' : 'ui-datatable__cell--free',
  ]
    .filter(Boolean)
    .join(' ');
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyState,
  sort,
  onSortChange,
  pagination,
  className = '',
}: DataTableProps<T>) {
  const { dir, locale, t } = useLocale();

  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const handleHeaderSort = (colKey: string) => {
    if (!onSortChange) {
      return;
    }
    if (sort?.key === colKey) {
      onSortChange({
        key: colKey,
        direction: sort.direction === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onSortChange({
        key: colKey,
        direction: 'asc',
      });
    }
  };

  const getRowKey = (row: T, index: number): string | number => {
    if (rowKey) {
      return rowKey(row, index);
    }
    if (
      row &&
      typeof row === 'object' &&
      'id' in row &&
      (typeof (row as { id: unknown }).id === 'number' ||
        typeof (row as { id: unknown }).id === 'string')
    ) {
      return (row as { id: number | string }).id;
    }
    return index;
  };

  return (
    <div className={`ui-datatable-card ${className}`.trim()}>
      <div className="ui-datatable-scroll">
        <table className="ui-datatable">
          <thead className="ui-datatable__head">
            <tr>
              {columns.map((col) => {
                const align = col.align ?? 'start';
                const isSortable = Boolean(onSortChange) && col.sortable !== false;
                const isSorted = sort?.key === col.key;
                const ariaSort = isSorted
                  ? sort?.direction === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : isSortable
                    ? 'none'
                    : undefined;

                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={col.width ? { inlineSize: col.width } : undefined}
                    className={cellClass(align, Boolean(col.numeric), true, 'ui-datatable__th')}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        className={`ui-datatable__sort-btn ${isSorted ? 'ui-datatable__sort-btn--active' : ''}`.trim()}
                        onClick={() => handleHeaderSort(col.key)}
                      >
                        <span className="ui-datatable__th-text">{col.header}</span>
                        <span
                          className="ui-datatable__sort-icon"
                          aria-hidden="true"
                        >
                          {isSorted ? (
                            sort?.direction === 'asc' ? (
                              <ArrowUp size={14} strokeWidth={1.75} />
                            ) : (
                              <ArrowDown size={14} strokeWidth={1.75} />
                            )
                          ) : (
                            <ArrowUpDown size={14} strokeWidth={1.75} />
                          )}
                        </span>
                      </button>
                    ) : (
                      <span className="ui-datatable__th-label">
                        <span className="ui-datatable__th-text">{col.header}</span>
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody
            className="ui-datatable__body"
            aria-busy={loading || undefined}
            onMouseOver={revealTruncated}
            onFocus={revealTruncated}
          >
            {loading ? (
              SKELETON_ROWS.map((rowIdx) => (
                <tr
                  key={`sk-${rowIdx}`}
                  className="ui-datatable__row ui-datatable__row--skeleton"
                  aria-hidden="true"
                >
                  {columns.map((col, colIdx) => {
                    const align = col.align ?? 'start';
                    return (
                      <td
                        key={col.key}
                        className={cellClass(align, Boolean(col.numeric), true, 'ui-datatable__td')}
                      >
                        <span
                          className="ui-datatable__skeleton"
                          style={{
                            inlineSize: col.numeric
                              ? '2.5em'
                              : SKELETON_WIDTHS[(rowIdx + colIdx) % SKELETON_WIDTHS.length],
                          }}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="ui-datatable__empty-cell"
                >
                  {emptyState ?? (
                    <div className="ui-datatable__empty-default">
                      {t.portal.table.emptyDefault}
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              rows.map((row, rowIdx) => (
                <tr
                  key={getRowKey(row, rowIdx)}
                  className="ui-datatable__row"
                >
                  {columns.map((col) => {
                    const align = col.align ?? 'start';
                    return (
                      <td
                        key={col.key}
                        className={cellClass(
                          align,
                          Boolean(col.numeric),
                          col.truncate !== false,
                          'ui-datatable__td',
                        )}
                      >
                        <div
                          className="ui-datatable__cell-text"
                          style={col.maxWidth ? { maxInlineSize: col.maxWidth } : undefined}
                        >
                          {col.render(row, rowIdx)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.lastPage > 1 ? (
        <footer
          className="ui-datatable__pagination"
          aria-label={t.portal.table.paginationAria}
        >
          <span className="ui-datatable__page-info">
            {interpolate(t.portal.table.pageOf, {
              current: formatNumber(pagination.currentPage, locale),
              last: formatNumber(pagination.lastPage, locale),
            })}
          </span>

          <div className="ui-datatable__page-controls">
            <Button
              variant="secondary"
              size="sm"
              icon={<PrevIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
              disabled={loading || pagination.currentPage <= 1}
              onClick={() =>
                pagination.onPageChange(pagination.currentPage - 1)
              }
            >
              {t.portal.table.previousPage}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              className="ui-datatable__next"
              icon={<NextIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
              disabled={
                loading || pagination.currentPage >= pagination.lastPage
              }
              onClick={() =>
                pagination.onPageChange(pagination.currentPage + 1)
              }
            >
              {t.portal.table.nextPage}
            </Button>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
