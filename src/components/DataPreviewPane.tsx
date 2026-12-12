import React, { useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  FoldVertical,
  ListTree,
  Maximize2,
  Table2,
  UnfoldVertical,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { formatRawTruncatedNotice, localizeSystemError } from '../i18n/translations';
import type { PathSegment, ViewMode } from '../types/pipeline';
import { formatByteSize, truncateRawPreview } from '../utils/largeDataGuard';
import { safeJsonStringify } from '../utils/pipelineEngine';
import { CodeEditor } from './CodeEditor';
import { JsonTableView } from './JsonTableView';
import { JsonTreeView, type TreeExpandSignal } from './JsonTreeView';

interface DataPreviewPaneProps {
  data: unknown;
  error: string | null;
  upstreamError?: boolean;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onExtractPath?: (segments: PathSegment[]) => void;
  nextStepCode?: string | null;
  nextStepNumber?: number;
  onFullscreen?: () => void;
  contextLabel: string;
  fileStem: string;
}

export function DataPreviewPane({
  data,
  error,
  upstreamError = false,
  viewMode,
  onViewModeChange,
  onExtractPath,
  nextStepCode,
  nextStepNumber,
  onFullscreen,
  contextLabel,
  fileStem,
}: DataPreviewPaneProps) {
  const { locale, t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [treeSignal, setTreeSignal] = useState<TreeExpandSignal>({ mode: 'default', version: 0 });
  const tabGroupId = useId();

  // Compute formatted Raw JSON lazily ONLY when Raw view is active (avoids serializing huge outputs on Tree/Table renders)
  const rawPreview = useMemo(() => {
    if (viewMode !== 'raw' || error) {
      return { text: '', truncated: false, totalChars: 0 };
    }
    const full = safeJsonStringify(data, 2);
    return truncateRawPreview(full);
  }, [data, error, viewMode]);

  const displayError = localizeSystemError(error, locale);
  const isTreeExpandable =
    viewMode === 'tree' && !displayError && data !== null && typeof data === 'object';

  const handleCopyJson = () => {
    if (error) return;
    const fullJson = safeJsonStringify(data, 2);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullJson).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadJson = () => {
    if (error) return;
    const fullJson = safeJsonStringify(data, 2);
    const blob = new Blob([fullJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileStem.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'output'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const viewTabs: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
    { id: 'tree', label: t.viewTree, icon: <ListTree className="h-3.5 w-3.5" /> },
    { id: 'table', label: t.viewTable, icon: <Table2 className="h-3.5 w-3.5" /> },
    { id: 'raw', label: t.viewRawJson, icon: <Code2 className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white dark:bg-[#12151C]">
      {/* Compact 32px Icon-Only Output Toolbar */}
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white px-2.5 dark:border-white/[0.07] dark:bg-[#12151C]">
        <div
          role="group"
          aria-label={`Output view mode for ${contextLabel}`}
          className="inline-flex items-center gap-0.5 rounded-md border border-black/[0.04] bg-[#F1F1EF] p-0.5 dark:border-white/[0.06] dark:bg-[#181C26]"
        >
          {viewTabs.map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                aria-label={`${tab.label} view for ${contextLabel}`}
                title={tab.label}
                onClick={() => onViewModeChange(tab.id)}
                className={`relative inline-flex h-5.5 w-6 items-center justify-center rounded-[5px] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:focus-visible:ring-emerald-400/50 ${
                  active
                    ? 'text-[#111318] dark:text-[#ECEFF4]'
                    : 'text-[#71717A] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:text-[#ECEFF4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`preview-tab-${tabGroupId}`}
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    className="absolute inset-0 rounded-[5px] bg-white shadow-[0_1px_2px_rgba(17,19,24,0.08)] dark:bg-[#252B3B] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  {tab.icon}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {isTreeExpandable && (
            <>
              <button
                type="button"
                onClick={() =>
                  setTreeSignal((s) => ({ mode: 'expand', version: s.version + 1 }))
                }
                aria-label={`Expand all nodes in ${contextLabel}`}
                title={t.expandAll}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
              >
                <UnfoldVertical className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setTreeSignal((s) => ({ mode: 'collapse', version: s.version + 1 }))
                }
                aria-label={`Collapse all nodes in ${contextLabel}`}
                title={t.collapseAll}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
              >
                <FoldVertical className="h-3.5 w-3.5" />
              </button>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.09]" />
            </>
          )}

          <button
            type="button"
            disabled={Boolean(error)}
            onClick={handleCopyJson}
            aria-label={`Copy JSON output for ${contextLabel}`}
            title={copied ? t.copied : t.copyJsonTitle}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40 dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            disabled={Boolean(error)}
            onClick={handleDownloadJson}
            aria-label={`Download JSON output for ${contextLabel}`}
            title={t.downloadJsonTitle}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40 dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          {onFullscreen && (
            <button
              type="button"
              onClick={onFullscreen}
              aria-label={`Fullscreen JSON output for ${contextLabel}`}
              title={t.fullscreen}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Truncated Raw Preview Notice */}
      {!displayError && viewMode === 'raw' && rawPreview.truncated && (
        <div className="shrink-0 border-b border-amber-500/20 bg-amber-50 px-2.5 py-1 font-sans text-[11px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {formatRawTruncatedNotice(formatByteSize(rawPreview.totalChars), locale)}
        </div>
      )}

      {/* Preview body or isolated error banner */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {displayError ? (
          <div
            role="alert"
            className="flex h-full flex-col justify-start overflow-auto bg-[#FAFAFB] p-3 dark:bg-[#0E1117]"
          >
            <div
              className={`rounded-xl border p-3 ${
                upstreamError
                  ? 'border-amber-500/25 bg-amber-50/90 text-amber-950 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200'
                  : 'border-rose-500/25 bg-rose-50/90 text-rose-950 dark:border-rose-400/25 dark:bg-rose-500/10 dark:text-rose-200'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    upstreamError
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold">
                    {upstreamError ? t.upstreamErrorTitle : t.executionErrorTitle}
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed opacity-85">
                    {displayError}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        ) : viewMode === 'tree' ? (
          <JsonTreeView
            data={data}
            onExtractPath={onExtractPath}
            nextStepCode={nextStepCode}
            nextStepNumber={nextStepNumber}
            contextLabel={contextLabel}
            expandSignal={treeSignal}
          />
        ) : viewMode === 'table' ? (
          <JsonTableView data={data} />
        ) : (
          <CodeEditor
            value={rawPreview.text}
            language="json"
            readOnly
            ariaLabel={`Raw JSON output for ${contextLabel}`}
          />
        )}
      </div>
    </div>
  );
}
