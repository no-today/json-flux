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
} from '../i18n/translations';
import type { PathSegment } from '../types/pipeline';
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
    return { text: 'null', className: 'text-[#94A3B8] italic' };
  }
  if (value === undefined) {
    return { text: 'undefined', className: 'text-[#94A3B8] italic' };
  }
  if (typeof value === 'string') {
    return { text: JSON.stringify(value), className: 'text-[#059669]' };
  }
  if (typeof value === 'number') {
    return { text: String(value), className: 'text-[#D97706] tabular-nums' };
  }
  if (typeof value === 'boolean') {
    return { text: String(value), className: 'text-[#7C3AED]' };
  }
  return { text: String(value), className: 'text-[#334155]' };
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
  const { locale } = useI18n();
  const [localOpen, setLocalOpen] = useState<boolean>(depth < defaultOpenDepth);
  const [lastSignalVersion, setLastSignalVersion] = useState<number>(expandAllSignal.version);

  if (expandAllSignal.version !== lastSignalVersion) {
    setLastSignalVersion(expandAllSignal.version);
    if (expandAllSignal.mode === 'expand') {
      setLocalOpen(true);
    } else if (expandAllSignal.mode === 'collapse') {
      setLocalOpen(depth === 0);
    }
  }

  const expandable = isExpandable(value);
  const isArr = Array.isArray(value);
  const entries = expandable
    ? isArr
      ? (value as unknown[]).map((item, idx) => ({
          key: String(idx),
          val: item,
          seg: { type: 'index' as const, index: idx },
        }))
      : Object.entries(value as Record<string, unknown>).map(([k, v]) => ({
          key: k,
          val: v,
          seg: { type: 'key' as const, key: k },
        }))
    : [];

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
        className={`group/row relative flex items-center gap-1 rounded-md px-1 py-[1px] transition-colors duration-100 hover:bg-[#111318]/[0.04] focus-within:bg-[#111318]/[0.04] ${
          isAlreadyExtracted ? 'bg-emerald-500/[0.045]' : ''
        }`}
        style={{ paddingLeft: `${depth * 13 + 4}px` }}
      >
        {/* Expand/collapse button or spacer */}
        {expandable && entries.length > 0 ? (
          <button
            type="button"
            onClick={() => setLocalOpen((o) => !o)}
            aria-expanded={localOpen}
            aria-label={`${localOpen ? 'Collapse' : 'Expand'} ${jsPath}`}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[#94A3B8] transition-colors hover:bg-black/[0.06] hover:text-[#111318] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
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
                  ? 'text-[#94A3B8] tabular-nums'
                  : 'font-medium text-[#1E293B]'
              }
            >
              {label}
            </span>
            <span className="text-[#94A3B8]">: </span>
          </span>
        )}

        {/* Value or container summary */}
        {expandable ? (
          <button
            type="button"
            onClick={() => entries.length > 0 && setLocalOpen((o) => !o)}
            className="flex min-w-0 items-center gap-1 truncate text-left text-[#64748B] transition-colors hover:text-[#111318]"
          >
            <span className="text-[#94A3B8]">{isArr ? '[' : '{'}</span>
            <span className="text-[11px] text-[#64748B] tabular-nums">
              {isArr
                ? formatItemsCount(entries.length, locale)
                : formatKeysCount(entries.length, locale)}
            </span>
            <span className="text-[#94A3B8]">{isArr ? ']' : '}'}</span>
          </button>
        ) : (
          <span
            className={`min-w-0 truncate ${primitiveDisplay?.className ?? ''}`}
            title={primitiveDisplay?.text}
          >
            {primitiveDisplay?.text}
          </span>
        )}

        {/* Direct Calm Inline Actions: Copy Path + Idempotent Extract (with Extracted Indicator) */}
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
              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[#71717A] transition-all duration-150 hover:bg-black/[0.06] hover:text-[#111318] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 shrink-0 ${
                isCopied
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100'
              }`}
            >
              {isCopied ? (
                <Check className="h-3 w-3 text-emerald-600" />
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
                  className="inline-flex h-5 items-center gap-0.5 rounded border border-emerald-500/25 bg-emerald-50 px-1 font-mono text-[10px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-600/50 shrink-0 tabular-nums"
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
                  className="inline-flex h-5 w-5 items-center justify-center rounded text-[#71717A] opacity-0 transition-all duration-150 hover:bg-emerald-50 hover:text-emerald-700 group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-600/50 shrink-0"
                >
                  <ArrowRightFromLine className="h-3 w-3" />
                </button>
              )
            )}
          </div>
        )}
      </div>

      {expandable && localOpen && entries.length > 0 && (
        <div className="relative">
          {entries.map((entry) => (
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
      <div className="flex h-full items-center justify-center bg-[#FAFAFB] p-4 text-center text-xs text-[#71717A]">
        {t.noOutputPrefix}{' '}
        <code className="mx-1 rounded bg-black/[0.05] px-1.5 py-0.5 font-mono text-[#7C3AED]">
          return
        </code>{' '}
        {t.noOutputSuffix}
      </div>
    );
  }

  return (
    <div
      aria-label={contextLabel}
      className="h-full overflow-auto bg-[#FAFAFB] px-2 py-1.5"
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
