import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { formatItemsCount, formatKeysCount, type Locale } from '../i18n/translations';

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
    return { text: value, isNumeric: false, muted: false, title: value };
  }
  if (Array.isArray(value)) {
    const preview = JSON.stringify(value);
    return {
      text: `[${formatItemsCount(value.length, locale)}]`,
      isNumeric: false,
      muted: true,
      title: preview,
    };
  }
  const keys = Object.keys(value as Record<string, unknown>);
  return {
    text: `{${formatKeysCount(keys.length, locale)}}`,
    isNumeric: false,
    muted: true,
    title: JSON.stringify(value),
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
  const strA = typeof a === 'object' ? JSON.stringify(a) : String(a);
  const strB = typeof b === 'object' ? JSON.stringify(b) : String(b);
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' }) * factor;
}

export function JsonTableView({ data }: JsonTableViewProps) {
  const { locale, t } = useI18n();
  const [sort, setSort] = useState<SortState | null>(null);

  const normalized = useMemo<{
    kind: 'empty' | 'table' | 'scalar';
    columns: string[];
    rows: Record<string, unknown>[];
  }>(() => {
    if (Array.isArray(data)) {
      if (data.length === 0) {
        return { kind: 'empty', columns: [], rows: [] };
      }
      const allObjects = data.every((item) => isPlainObject(item));
      if (allObjects) {
        const colSet = new Set<string>();
        for (const row of data as Record<string, unknown>[]) {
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

  const numericColumns = useMemo(() => {
    const set = new Set<string>();
    if (normalized.kind !== 'table') return set;
    for (const col of normalized.columns) {
      const hasVal = normalized.rows.some((r) => r[col] !== null && r[col] !== undefined);
      const allNum = normalized.rows.every(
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
      <div className="flex h-full items-center justify-center bg-[#FAFAFB] p-6 text-xs text-[#71717A]">
        {t.emptyCollection}
      </div>
    );
  }

  if (normalized.kind === 'scalar') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#FAFAFB] p-6 text-center">
        <span className="text-xs text-[#71717A]">{t.scalarOutput}</span>
        <code className="rounded-lg border border-black/[0.08] bg-white px-3 py-1.5 font-mono text-xs text-[#059669] shadow-2xs">
          {data === undefined ? 'undefined' : JSON.stringify(data)}
        </code>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-auto bg-[#FAFAFB]">
      <table className="w-full border-collapse text-left font-mono text-[11.5px]">
        <thead className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs">
          <tr className="border-b border-black/[0.07]">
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
                  className={`whitespace-nowrap px-2.5 py-1.5 font-sans text-[11px] font-semibold text-[#52525B] ${
                    isNumeric ? 'text-right' : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col)}
                    className={`inline-flex items-center gap-1 transition-colors hover:text-[#111318] focus-visible:outline-none focus-visible:text-[#111318] ${
                      isNumeric ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span>{col}</span>
                    {isSorted ? (
                      sort.direction === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#111318]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#111318]" />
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
        <tbody className="divide-y divide-black/[0.05] bg-white">
          {sortedRows.map((row, rowIdx) => (
            <tr key={rowIdx} className="transition-colors duration-100 hover:bg-[#F7F7F6]">
              {normalized.columns.map((col) => {
                const cell = formatCellValue(row[col], locale);
                const isNumeric = numericColumns.has(col) || cell.isNumeric;
                return (
                  <td
                    key={col}
                    title={cell.title}
                    className={`max-w-[180px] truncate px-2.5 py-1.5 ${
                      isNumeric
                        ? 'text-right font-medium tabular-nums text-[#D97706]'
                        : 'text-[#18181B]'
                    } ${cell.muted ? 'text-[#94A3B8]' : ''}`}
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
  );
}
