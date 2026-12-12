import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  formatItemsCount,
  formatKeysCount,
  formatLoadMoreItems,
  formatTableShowingRows,
  type Locale,
} from '../i18n/translations';
import {
  getPagedSlice,
  safePreviewTooltip,
  TABLE_COLUMN_SAMPLE_SIZE,
  TABLE_PAGE_SIZE,
} from '../utils/largeDataGuard';

interface JsonTableViewProps {
  data: unknown;
}

type SortDirection = 'asc' | 'desc';

interface SortState {
  column: string;
  direction: SortDirection;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function formatCellValue(
  value: unknown,
  locale: Locale
): { text: string; isNumeric: boolean; muted: boolean; title: string } {
  if (value === null) {
    return { text: 'null', isNumeric: false, muted: true, title: 'null' };
  }
  if (value === undefined) {
    return { text: '—', isNumeric: false, muted: true, title: 'undefined' };
  }
  if (typeof value === 'number') {
    return { text: value.toLocaleString('en-US'), isNumeric: true, muted: false, title: String(value) };
  }
  if (typeof value === 'boolean') {
    return { text: String(value), isNumeric: false, muted: false, title: String(value) };
  }
  if (typeof value === 'string') {
    const truncated = value.length > 180 ? `${value.slice(0, 180)}…` : value;
    return { text: truncated, isNumeric: false, muted: false, title: safePreviewTooltip(value) };
  }
  if (Array.isArray(value)) {
    return {
      text: `[${formatItemsCount(value.length, locale)}]`,
      isNumeric: false,
      muted: true,
      title: safePreviewTooltip(value),
    };
  }
  const keys = Object.keys(value as Record<string, unknown>);
  return {
    text: `{${formatKeysCount(keys.length, locale)}}`,
    isNumeric: false,
    muted: true,
    title: safePreviewTooltip(value),
  };
}

function compareValues(a: unknown, b: unknown, direction: SortDirection): number {
  const factor = direction === 'asc' ? 1 : -1;
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') {
    return (a - b) * factor;
  }
  const strA = typeof a === 'object' ? safePreviewTooltip(a, 80) : String(a);
  const strB = typeof b === 'object' ? safePreviewTooltip(b, 80) : String(b);
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' }) * factor;
}

export function JsonTableView({ data }: JsonTableViewProps) {
  const { locale, t } = useI18n();
  const [sort, setSort] = useState<SortState | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(TABLE_PAGE_SIZE);

  // Reset pagination whenever underlying dataset changes
  useEffect(() => {
    setVisibleLimit(TABLE_PAGE_SIZE);
  }, [data]);

  const normalized = useMemo<{
    kind: 'empty' | 'table' | 'scalar';
    columns: string[];
    rows: Record<string, unknown>[];
  }>(() => {
    if (Array.isArray(data)) {
      if (data.length === 0) {
        return { kind: 'empty', columns: [], rows: [] };
      }
      const sampleCount = Math.min(data.length, TABLE_COLUMN_SAMPLE_SIZE);
      let allObjects = true;
      for (let i = 0; i < sampleCount; i++) {
        if (!isPlainObject(data[i])) {
          allObjects = false;
          break;
        }
      }
      if (allObjects) {
        const colSet = new Set<string>();
        for (let i = 0; i < sampleCount; i++) {
          const row = data[i] as Record<string, unknown>;
          for (const k of Object.keys(row)) {
            colSet.add(k);
          }
        }
        return {
          kind: 'table',
          columns: Array.from(colSet),
          rows: data as Record<string, unknown>[],
        };
      }
      return {
        kind: 'table',
        columns: ['#', 'value'],
        rows: data.map((val, idx): Record<string, unknown> => ({ '#': idx, value: val })),
      };
    }

    if (isPlainObject(data)) {
      const entries = Object.entries(data);
      if (entries.length === 0) {
        return { kind: 'empty', columns: [], rows: [] };
      }
      return {
        kind: 'table',
        columns: ['key', 'value'],
        rows: entries.map(([key, value]): Record<string, unknown> => ({ key, value })),
      };
    }

    return { kind: 'scalar', columns: [], rows: [] };
  }, [data]);

  const sortedRows = useMemo(() => {
    if (normalized.kind !== 'table' || !sort || !normalized.columns.includes(sort.column)) {
      return normalized.rows;
    }
    return [...normalized.rows].sort((a, b) =>
      compareValues(a[sort.column], b[sort.column], sort.direction)
    );
  }, [normalized, sort]);

  const pagedRows = useMemo(
    () => getPagedSlice(sortedRows, visibleLimit),
    [sortedRows, visibleLimit]
  );

  const numericColumns = useMemo(() => {
    const set = new Set<string>();
    if (normalized.kind !== 'table') return set;
    const sample = normalized.rows.slice(0, TABLE_COLUMN_SAMPLE_SIZE);
    for (const col of normalized.columns) {
      const hasVal = sample.some((r) => r[col] !== null && r[col] !== undefined);
      const allNum = sample.every(
        (r) => r[col] === null || r[col] === undefined || typeof r[col] === 'number'
      );
      if (hasVal && allNum) {
        set.add(col);
      }
    }
    return set;
  }, [normalized]);

  const toggleSort = (col: string) => {
    setSort((prev) => {
      if (!prev || prev.column !== col) {
        return { column: col, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { column: col, direction: 'desc' };
      }
      return null;
    });
  };

  if (normalized.kind === 'empty') {
    return (
      <div className="flex h-full items-center justify-center bg-[#FAFAFB] p-6 text-xs text-[#71717A] dark:bg-[#0E1117] dark:text-[#8E96A4]">
        {t.emptyCollection}
      </div>
    );
  }

  if (normalized.kind === 'scalar') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#FAFAFB] p-6 text-center dark:bg-[#0E1117]">
        <span className="text-xs text-[#71717A] dark:text-[#8E96A4]">{t.scalarOutput}</span>
        <code className="max-w-full truncate rounded-lg border border-black/[0.08] bg-white px-3 py-1.5 font-mono text-xs text-[#059669] shadow-2xs dark:border-white/[0.08] dark:bg-[#12151C] dark:text-[#34D399]">
          {data === undefined ? 'undefined' : safePreviewTooltip(data, 200)}
        </code>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#FAFAFB] dark:bg-[#0E1117]">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left font-mono text-[11.5px]">
          <thead className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs dark:bg-[#12151C]/95">
            <tr className="border-b border-black/[0.07] dark:border-white/[0.07]">
              {normalized.columns.map((col) => {
                const isSorted = sort?.column === col;
                const isNumeric = numericColumns.has(col);
                return (
                  <th
                    key={col}
                    scope="col"
                    aria-sort={
                      isSorted
                        ? sort.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                    className={`whitespace-nowrap px-2.5 py-1.5 font-sans text-[11px] font-semibold text-[#52525B] dark:text-[#9CA3AF] ${
                      isNumeric ? 'text-right' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col)}
                      className={`inline-flex items-center gap-1 transition-colors hover:text-[#111318] focus-visible:outline-none focus-visible:text-[#111318] dark:hover:text-[#ECEFF4] dark:focus-visible:text-[#ECEFF4] ${
                        isNumeric ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col}</span>
                      {isSorted ? (
                        sort.direction === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-[#111318] dark:text-emerald-400" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[#111318] dark:text-emerald-400" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-35" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05] bg-white dark:divide-white/[0.05] dark:bg-[#0E1117]">
            {pagedRows.visible.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className="transition-colors duration-100 hover:bg-[#F7F7F6] dark:hover:bg-white/[0.035]"
              >
                {normalized.columns.map((col) => {
                  const cell = formatCellValue(row[col], locale);
                  const isNumeric = numericColumns.has(col) || cell.isNumeric;
                  return (
                    <td
                      key={col}
                      title={cell.title}
                      className={`max-w-[180px] truncate px-2.5 py-1.5 ${
                        isNumeric
                          ? 'text-right font-medium tabular-nums text-[#D97706] dark:text-[#FBBF24]'
                          : 'text-[#18181B] dark:text-[#E2E8F0]'
                      } ${cell.muted ? 'text-[#94A3B8] dark:text-[#64748B]' : ''}`}
                    >
                      {cell.text}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Anti-freeze pagination bar shown only when dataset exceeds current page */}
      {pagedRows.remaining > 0 && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-black/[0.06] bg-white/95 px-2.5 py-1.5 text-[11px] dark:border-white/[0.07] dark:bg-[#12151C]/95">
          <span className="font-mono text-[#71717A] tabular-nums dark:text-[#8E96A4]">
            {formatTableShowingRows(pagedRows.visible.length, pagedRows.total, locale)}
          </span>
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + TABLE_PAGE_SIZE)}
            className="inline-flex items-center rounded-md border border-black/[0.09] bg-[#FAFAFB] px-2 py-0.5 font-medium text-[#111318] transition-colors hover:border-black/25 hover:bg-white dark:border-white/[0.1] dark:bg-[#181C26] dark:text-[#ECEFF4] dark:hover:border-white/25 dark:hover:bg-[#1E2330]"
          >
            {formatLoadMoreItems(TABLE_PAGE_SIZE, pagedRows.remaining, locale)}
          </button>
        </div>
      )}
    </div>
  );
}
