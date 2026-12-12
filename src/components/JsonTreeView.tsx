import React, { useMemo, useState } from 'react';
import {
  ArrowRightFromLine,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  formatAlreadyExtractedTitle,
  formatCopyPathTitle,
  formatExtractPathTitle,
  formatItemsCount,
  formatKeysCount,
  formatLoadMoreItems,
} from '../i18n/translations';
import type { PathSegment } from '../types/pipeline';
import { getPagedSlice, TREE_PAGE_SIZE } from '../utils/largeDataGuard';
import {
  formatJsAccessPath,
  generateExtractCodeForValue,
  normalizeCode,
} from '../utils/pathExtractor';

export interface TreeExpandSignal {
  mode: 'default' | 'expand' | 'collapse';
  version: number;
}

interface JsonTreeViewProps {
  data: unknown;
  onExtractPath?: (segments: PathSegment[]) => void;
  nextStepCode?: string | null;
  nextStepNumber?: number;
  contextLabel: string;
  expandSignal?: TreeExpandSignal;
}

interface TreeNodeProps {
  label?: string;
  value: unknown;
  segments: PathSegment[];
  depth: number;
  defaultOpenDepth: number;
  canExtract: boolean;
  normalizedNextStepCode: string | null;
  nextStepNumber?: number;
  copiedPath: string | null;
  onCopyPath: (path: string) => void;
  onExtractPath?: (segments: PathSegment[]) => void;
  expandAllSignal: TreeExpandSignal;
}

function isExpandable(value: unknown): value is Record<string, unknown> | unknown[] {
  return value !== null && typeof value === 'object';
}

function formatPrimitive(value: unknown): { text: string; className: string } {
  if (value === null) {
    return { text: 'null', className: 'text-[#94A3B8] dark:text-[#64748B] italic' };
  }
  if (value === undefined) {
    return { text: 'undefined', className: 'text-[#94A3B8] dark:text-[#64748B] italic' };
  }
  if (typeof value === 'string') {
    const truncated = value.length > 300 ? `${value.slice(0, 300)}…` : value;
    return { text: JSON.stringify(truncated), className: 'text-[#059669] dark:text-[#34D399]' };
  }
  if (typeof value === 'number') {
    return { text: String(value), className: 'text-[#D97706] dark:text-[#FBBF24] tabular-nums' };
  }
  if (typeof value === 'boolean') {
    return { text: String(value), className: 'text-[#7C3AED] dark:text-[#C084FC]' };
  }
  return { text: String(value), className: 'text-[#334155] dark:text-[#CBD5E1]' };
}

function TreeNode({
  label,
  value,
  segments,
  depth,
  defaultOpenDepth,
  canExtract,
  normalizedNextStepCode,
  nextStepNumber,
  copiedPath,
  onCopyPath,
  onExtractPath,
  expandAllSignal,
}: TreeNodeProps) {
  const { locale, t } = useI18n();
  const expandable = isExpandable(value);
  const isArr = Array.isArray(value);
  const totalCount = expandable
    ? isArr
      ? (value as unknown[]).length
      : Object.keys(value as Record<string, unknown>).length
    : 0;

  const [localOpen, setLocalOpen] = useState<boolean>(
    depth < defaultOpenDepth && (depth === 0 || totalCount <= 50)
  );
  const [visibleLimit, setVisibleLimit] = useState<number>(TREE_PAGE_SIZE);
  const [lastSignalVersion, setLastSignalVersion] = useState<number>(expandAllSignal.version);

  if (expandAllSignal.version !== lastSignalVersion) {
    setLastSignalVersion(expandAllSignal.version);
    if (expandAllSignal.mode === 'expand') {
      // Prevent runaway DOM explosion when clicking Expand All on massive datasets
      setLocalOpen(totalCount <= 50 ? true : depth < 3);
    } else if (expandAllSignal.mode === 'collapse') {
      setLocalOpen(depth === 0);
      setVisibleLimit(TREE_PAGE_SIZE);
    }
  }

  // Only slice visible entries when expanded so collapsed large nodes cost O(1)
  const pagedEntries = useMemo(() => {
    if (!expandable || !localOpen || totalCount === 0) {
      return { visible: [] as Array<{ key: string; val: unknown; seg: PathSegment }>, remaining: 0, total: totalCount };
    }
    if (isArr) {
      const arr = value as unknown[];
      const count = Math.min(arr.length, visibleLimit);
      const visible: Array<{ key: string; val: unknown; seg: PathSegment }> = [];
      for (let idx = 0; idx < count; idx++) {
        visible.push({
          key: String(idx),
          val: arr[idx],
          seg: { type: 'index', index: idx },
        });
      }
      return { visible, remaining: Math.max(0, arr.length - count), total: arr.length };
    }
    const keys = Object.keys(value as Record<string, unknown>);
    const sliced = getPagedSlice(keys, visibleLimit);
    const obj = value as Record<string, unknown>;
    return {
      visible: sliced.visible.map((k) => ({
        key: k,
        val: obj[k],
        seg: { type: 'key' as const, key: k },
      })),
      remaining: sliced.remaining,
      total: sliced.total,
    };
  }, [expandable, isArr, localOpen, totalCount, value, visibleLimit]);

  const jsPath = formatJsAccessPath(segments);
  const isCopied = copiedPath === jsPath;
  const showActions = segments.length > 0;

  // Lightweight O(depth) extraction descriptor for clear tooltip + duplicate prevention state
  const extractMeta =
    showActions && canExtract ? generateExtractCodeForValue(value, segments, locale) : null;
  const isAlreadyExtracted = Boolean(
    extractMeta &&
      normalizedNextStepCode &&
      normalizeCode(extractMeta.code) === normalizedNextStepCode
  );

  const primitiveDisplay = !expandable ? formatPrimitive(value) : null;

  return (
    <div className="font-mono text-[12px] leading-[1.58]">
      <div
        className={`group/row relative flex items-center gap-1 rounded-md px-1 py-[1px] transition-colors duration-100 hover:bg-[#111318]/[0.04] focus-within:bg-[#111318]/[0.04] dark:hover:bg-white/[0.05] dark:focus-within:bg-white/[0.05] ${
          isAlreadyExtracted ? 'bg-emerald-500/[0.05] dark:bg-emerald-500/[0.09]' : ''
        }`}
        style={{ paddingLeft: `${depth * 13 + 4}px` }}
      >
        {/* Expand/collapse button or spacer */}
        {expandable && totalCount > 0 ? (
          <button
            type="button"
            onClick={() => setLocalOpen((o) => !o)}
            aria-expanded={localOpen}
            aria-label={`${localOpen ? 'Collapse' : 'Expand'} ${jsPath}`}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[#94A3B8] transition-colors hover:bg-black/[0.06] hover:text-[#111318] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:text-[#64748B] dark:hover:bg-white/[0.08] dark:hover:text-[#ECEFF4] dark:focus-visible:ring-emerald-400/50"
          >
            {localOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        ) : (
          <span className="inline-block h-4 w-4 shrink-0" aria-hidden="true" />
        )}

        {/* Key / Index label */}
        {label !== undefined && (
          <span className="shrink-0">
            <span
              className={
                /^\d+$/.test(label)
                  ? 'text-[#94A3B8] dark:text-[#64748B] tabular-nums'
                  : 'font-medium text-[#1E293B] dark:text-[#E2E8F0]'
              }
            >
              {label}
            </span>
            <span className="text-[#94A3B8] dark:text-[#64748B]">: </span>
          </span>
        )}

        {/* Value or container summary */}
        {expandable ? (
          <button
            type="button"
            onClick={() => totalCount > 0 && setLocalOpen((o) => !o)}
            className="flex min-w-0 items-center gap-1 truncate text-left text-[#64748B] transition-colors hover:text-[#111318] dark:text-[#8E96A4] dark:hover:text-[#ECEFF4]"
          >
            <span className="text-[#94A3B8] dark:text-[#5A6270]">{isArr ? '[' : '{'}</span>
            <span className="text-[11px] text-[#64748B] dark:text-[#8E96A4] tabular-nums">
              {isArr
                ? formatItemsCount(totalCount, locale)
                : formatKeysCount(totalCount, locale)}
            </span>
            <span className="text-[#94A3B8] dark:text-[#5A6270]">{isArr ? ']' : '}'}</span>
          </button>
        ) : (
          <span
            className={`min-w-0 truncate ${primitiveDisplay?.className ?? ''}`}
            title={primitiveDisplay?.text}
          >
            {primitiveDisplay?.text}
          </span>
        )}

        {/* Direct Calm Inline Actions: Copy Path + Idempotent Extract */}
        {showActions && (
          <div className="ml-auto flex shrink-0 items-center gap-0.5 pl-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopyPath(jsPath);
              }}
              aria-label={`Copy path ${jsPath}`}
              title={formatCopyPathTitle(jsPath, locale)}
              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[#71717A] transition-all duration-150 hover:bg-black/[0.06] hover:text-[#111318] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:text-[#8E96A4] dark:hover:bg-white/[0.08] dark:hover:text-[#ECEFF4] shrink-0 ${
                isCopied
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100'
              }`}
            >
              {isCopied ? (
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>

            {canExtract && onExtractPath && extractMeta && (
              isAlreadyExtracted && nextStepNumber !== undefined ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onExtractPath(segments);
                  }}
                  aria-label={`Jump to extracted step ${nextStepNumber} for ${extractMeta.canonicalPath}`}
                  title={formatAlreadyExtractedTitle(extractMeta.canonicalPath, nextStepNumber, locale)}
                  className="inline-flex h-5 items-center gap-0.5 rounded border border-emerald-500/25 bg-emerald-50 px-1 font-mono text-[10px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-600/50 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 shrink-0 tabular-nums"
                >
                  <Check className="h-2.5 w-2.5 shrink-0" />
                  <span>{nextStepNumber}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onExtractPath(segments);
                  }}
                  aria-label={`Extract ${extractMeta.canonicalPath}`}
                  title={formatExtractPathTitle(extractMeta.canonicalPath, locale)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded text-[#71717A] opacity-0 transition-all duration-150 hover:bg-emerald-50 hover:text-emerald-700 group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-600/50 dark:text-[#8E96A4] dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300 shrink-0"
                >
                  <ArrowRightFromLine className="h-3 w-3" />
                </button>
              )
            )}
          </div>
        )}
      </div>

      {expandable && localOpen && pagedEntries.visible.length > 0 && (
        <div className="relative">
          {pagedEntries.visible.map((entry) => (
            <TreeNode
              key={entry.key}
              label={entry.key}
              value={entry.val}
              segments={[...segments, entry.seg]}
              depth={depth + 1}
              defaultOpenDepth={defaultOpenDepth}
              canExtract={canExtract}
              normalizedNextStepCode={normalizedNextStepCode}
              nextStepNumber={nextStepNumber}
              copiedPath={copiedPath}
              onCopyPath={onCopyPath}
              onExtractPath={onExtractPath}
              expandAllSignal={expandAllSignal}
            />
          ))}

          {pagedEntries.remaining > 0 && (
            <div
              className="flex items-center gap-2 py-1"
              style={{ paddingLeft: `${(depth + 1) * 13 + 22}px` }}
            >
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + TREE_PAGE_SIZE)}
                className="inline-flex items-center rounded-md border border-black/[0.08] bg-white px-2 py-0.5 font-sans text-[11px] font-medium text-[#334155] transition-colors hover:border-black/20 hover:text-[#111318] dark:border-white/[0.1] dark:bg-[#161A23] dark:text-[#CBD5E1] dark:hover:border-white/25 dark:hover:text-white"
              >
                {formatLoadMoreItems(TREE_PAGE_SIZE, pagedEntries.remaining, locale)}
              </button>
              {pagedEntries.total <= 2000 && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit(pagedEntries.total)}
                  className="font-sans text-[11px] font-medium text-[#71717A] transition-colors hover:text-[#111318] dark:text-[#8E96A4] dark:hover:text-[#ECEFF4]"
                >
                  {t.showAll}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const DEFAULT_EXPAND_SIGNAL: TreeExpandSignal = { mode: 'default', version: 0 };

export function JsonTreeView({
  data,
  onExtractPath,
  nextStepCode,
  nextStepNumber,
  contextLabel,
  expandSignal = DEFAULT_EXPAND_SIGNAL,
}: JsonTreeViewProps) {
  const { t } = useI18n();
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const normalizedNextStepCode = useMemo(
    () => (nextStepCode ? normalizeCode(nextStepCode) : null),
    [nextStepCode]
  );

  const handleCopyPath = (path: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(path).catch(() => {});
    }
    setCopiedPath(path);
    window.setTimeout(() => {
      setCopiedPath((curr) => (curr === path ? null : curr));
    }, 1400);
  };

  if (data === undefined) {
    return (
      <div className="flex h-full items-center justify-center bg-[#FAFAFB] p-4 text-center text-xs text-[#71717A] dark:bg-[#0E1117] dark:text-[#8E96A4]">
        {t.noOutputPrefix}{' '}
        <code className="mx-1 rounded bg-black/[0.05] px-1.5 py-0.5 font-mono text-[#7C3AED] dark:bg-white/[0.08] dark:text-[#C084FC]">
          return
        </code>{' '}
        {t.noOutputSuffix}
      </div>
    );
  }

  return (
    <div
      aria-label={contextLabel}
      className="h-full overflow-auto bg-[#FAFAFB] px-2 py-1.5 dark:bg-[#0E1117]"
    >
      <TreeNode
        value={data}
        segments={[]}
        depth={0}
        defaultOpenDepth={2}
        canExtract={Boolean(onExtractPath)}
        normalizedNextStepCode={normalizedNextStepCode}
        nextStepNumber={nextStepNumber}
        copiedPath={copiedPath}
        onCopyPath={handleCopyPath}
        onExtractPath={onExtractPath}
        expandAllSignal={expandSignal}
      />
    </div>
  );
}
