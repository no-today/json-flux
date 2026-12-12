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
import { localizeSystemError } from '../i18n/translations';
import type { PathSegment, ViewMode } from '../types/pipeline';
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

  const rawJson = useMemo(() => safeJsonStringify(data, 2), [data]);
  const displayError = localizeSystemError(error, locale);
  const isTreeExpandable =
    viewMode === 'tree' && !displayError && data !== null && typeof data === 'object';

  const handleCopyJson = () => {
    if (error) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(rawJson).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadJson = () => {
    if (error) return;
    const blob = new Blob([rawJson], { type: 'application/json;charset=utf-8' });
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
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
      {/* Compact 32px Icon-Only Output Toolbar */}
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white px-2.5">
        <div
          role="group"
          aria-label={`Output view mode for ${contextLabel}`}
          className="inline-flex items-center gap-0.5 rounded-md border border-black/[0.04] bg-[#F1F1EF] p-0.5"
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
                className={`relative inline-flex h-5.5 w-6 items-center justify-center rounded-[5px] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 ${
                  active ? 'text-[#111318]' : 'text-[#71717A] hover:text-[#111318]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`preview-tab-${tabGroupId}`}
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    className="absolute inset-0 rounded-[5px] bg-white shadow-[0_1px_2px_rgba(17,19,24,0.08)]"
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
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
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
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
              >
                <FoldVertical className="h-3.5 w-3.5" />
              </button>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-black/[0.08]" />
            </>
          )}

          <button
            type="button"
            disabled={Boolean(error)}
            onClick={handleCopyJson}
            aria-label={`Copy JSON output for ${contextLabel}`}
            title={copied ? t.copied : t.copyJsonTitle}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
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
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          {onFullscreen && (
            <button
              type="button"
              onClick={onFullscreen}
              aria-label={`Fullscreen JSON output for ${contextLabel}`}
              title={t.fullscreen}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Preview body or isolated error banner */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {displayError ? (
          <div
            role="alert"
            className="flex h-full flex-col justify-start overflow-auto bg-[#FAFAFB] p-3"
          >
            <div
              className={`rounded-xl border p-3 ${
                upstreamError
                  ? 'border-amber-500/25 bg-amber-50/90 text-amber-950'
                  : 'border-rose-500/25 bg-rose-50/90 text-rose-950'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    upstreamError ? 'text-amber-600' : 'text-rose-600'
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
            value={rawJson}
            language="json"
            readOnly
            ariaLabel={`Raw JSON output for ${contextLabel}`}
          />
        )}
      </div>
    </div>
  );
}
