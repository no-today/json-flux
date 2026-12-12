import React, { useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  ChevronRight,
  Code2,
  Database,
  FoldVertical,
  ListTree,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  Table2,
  UnfoldVertical,
  Upload,
  WrapText,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import {
  formatDataSummaryLabel,
  formatImportInvalidJson,
  localizeSystemError,
} from '../i18n/translations';
import type { DataSummary, PathSegment, SourceViewMode } from '../types/pipeline';
import { shouldAutoFormatImport } from '../utils/largeDataGuard';
import { formatJsonString, minifyJsonString } from '../utils/pipelineEngine';
import { CodeEditor } from './CodeEditor';
import { JsonTableView } from './JsonTableView';
import { JsonTreeView, type TreeExpandSignal } from './JsonTreeView';

interface SourceColumnProps {
  rawJson: string;
  parsedData: unknown;
  parseError: string | null;
  summary: DataSummary;
  viewMode: SourceViewMode;
  collapsed: boolean;
  highlighted: boolean;
  onRawJsonChange: (next: string) => void;
  onViewModeChange: (mode: SourceViewMode) => void;
  onToggleCollapse: () => void;
  onExtractPath: (segments: PathSegment[]) => void;
  nextStepCode?: string | null;
  nextStepNumber?: number;
  onFullscreen?: () => void;
  onLargeFileLoaded?: (bytes: number) => void;
  columnRef: (el: HTMLElement | null) => void;
}

export function SourceColumn({
  rawJson,
  parsedData,
  parseError,
  summary,
  viewMode,
  collapsed,
  highlighted,
  onRawJsonChange,
  onViewModeChange,
  onToggleCollapse,
  onExtractPath,
  nextStepCode,
  nextStepNumber,
  onFullscreen,
  onLargeFileLoaded,
  columnRef,
}: SourceColumnProps) {
  const { locale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [treeSignal, setTreeSignal] = useState<TreeExpandSignal>({ mode: 'default', version: 0 });
  const tabGroupId = useId();

  const handleFormat = () => {
    const { result, error } = formatJsonString(rawJson);
    if (!error) {
      onRawJsonChange(result);
      setImportError(null);
    }
  };

  const handleMinify = () => {
    const { result, error } = minifyJsonString(rawJson);
    if (!error) {
      onRawJsonChange(result);
      setImportError(null);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isLarge = !shouldAutoFormatImport(file.size);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      try {
        if (isLarge) {
          // Validate without expensive pretty-print string amplification, and stay in fast paginated tree view
          JSON.parse(content);
          onRawJsonChange(content);
          onViewModeChange('tree');
          setImportError(null);
          onLargeFileLoaded?.(file.size);
        } else {
          const parsed = JSON.parse(content);
          onRawJsonChange(JSON.stringify(parsed, null, 2));
          setImportError(null);
        }
      } catch {
        onRawJsonChange(content);
        onViewModeChange('raw');
        setImportError(formatImportInvalidJson(file.name, locale));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (collapsed) {
    return (
      <section
        ref={columnRef}
        aria-label={`${t.sourceData} (collapsed)`}
        className={`studio-card flex h-full w-10 shrink-0 flex-col items-center justify-between rounded-xl py-2.5 transition-all duration-200 hover:border-black/15 dark:hover:border-white/15 ${
          highlighted ? 'studio-card-active' : ''
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={t.expandSource}
          title={t.expandSource}
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex flex-1 flex-col items-center justify-center gap-2 py-2 text-[#27272A] transition-colors hover:text-[#111318] dark:text-[#CBD5E1] dark:hover:text-white"
        >
          <span
            className={`writing-vertical-rl text-[11.5px] font-semibold ${
              locale === 'zh' ? 'tracking-[0.14em]' : 'rotate-180 tracking-wide'
            }`}
          >
            {t.sourceData}
          </span>
        </button>

        <span
          className={`writing-vertical-rl rotate-180 font-mono text-[10.5px] font-medium tabular-nums ${
            parseError
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {formatDataSummaryLabel(summary, locale)}
        </span>
      </section>
    );
  }

  const tabs: Array<{ id: SourceViewMode; label: string; icon: React.ReactNode }> = [
    { id: 'tree', label: t.viewTree, icon: <ListTree className="h-3.5 w-3.5" /> },
    { id: 'table', label: t.viewTable, icon: <Table2 className="h-3.5 w-3.5" /> },
    { id: 'raw', label: t.viewRawJson, icon: <Code2 className="h-3.5 w-3.5" /> },
  ];

  const localizedParseError = localizeSystemError(parseError, locale);
  const isTreeExpandable =
    viewMode === 'tree' && !parseError && parsedData !== null && typeof parsedData === 'object';

  return (
    <section
      ref={columnRef}
      aria-label={t.sourceData}
      className={`studio-card flex h-full min-w-[420px] flex-1 flex-col overflow-hidden rounded-xl transition-shadow duration-200 ${
        parseError ? 'studio-card-error' : highlighted ? 'studio-card-active' : ''
      }`}
    >
      {/* Single Merged Ultra-Compact Column Toolbar (36px) */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-1.5 border-b border-black/[0.06] bg-white px-2.5 dark:border-white/[0.07] dark:bg-[#12151C]">
        {/* Left: Source Origin Identity + Compact Count */}
        <div title={t.sourceOriginTitle} className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-600/[0.1] text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
          >
            <Database className="h-3 w-3" />
          </span>
          <h2 className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#ECEFF4]">
            {t.sourceData}
          </h2>
          <span
            className={`font-mono text-[10.5px] font-medium tabular-nums whitespace-nowrap ${
              parseError
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatDataSummaryLabel(summary, locale)}
          </span>
        </div>

        {/* Right: Icon-Only View Switcher + Contextual Tools + Collapse */}
        <div className="flex shrink-0 items-center gap-1">
          <div
            role="group"
            aria-label="Source Data view mode"
            className="inline-flex items-center gap-0.5 rounded-md border border-black/[0.04] bg-[#F1F1EF] p-0.5 dark:border-white/[0.06] dark:bg-[#181C26] shrink-0"
          >
            {tabs.map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={tab.label}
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
                      layoutId={`source-tab-${tabGroupId}`}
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

          <span aria-hidden="true" className="h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.09]" />

          <div className="flex items-center gap-0.5 shrink-0">
            {isTreeExpandable && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setTreeSignal((s) => ({ mode: 'expand', version: s.version + 1 }))
                  }
                  aria-label={`Expand all nodes in ${t.sourceData}`}
                  title={t.expandAll}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
                >
                  <UnfoldVertical className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTreeSignal((s) => ({ mode: 'collapse', version: s.version + 1 }))
                  }
                  aria-label={`Collapse all nodes in ${t.sourceData}`}
                  title={t.collapseAll}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
                >
                  <FoldVertical className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            {viewMode === 'raw' && (
              <>
                <button
                  type="button"
                  onClick={handleFormat}
                  disabled={Boolean(parseError)}
                  title={t.formatTitle}
                  aria-label="Format source JSON"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40 dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
                >
                  <WrapText className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleMinify}
                  disabled={Boolean(parseError)}
                  title={t.minifyTitle}
                  aria-label="Minify source JSON"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40 dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t.importTitle}
              aria-label="Import .json file"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>

            {onFullscreen && (
              <button
                type="button"
                onClick={onFullscreen}
                title={t.fullscreen}
                aria-label={`${t.fullscreen} ${t.sourceData}`}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse Source Data column"
              title={t.collapseColumn}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Inline JSON Parse Error Banner */}
      {(localizedParseError || importError) && (
        <div
          role="alert"
          className="flex items-start gap-2 border-b border-rose-500/20 bg-rose-50 px-3 py-1.5 text-xs text-rose-900 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="min-w-0 flex-1 font-mono text-[11px] leading-snug">
            {importError ?? localizedParseError}
          </div>
        </div>
      )}

      {/* Single-pane Body */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {viewMode === 'raw' ? (
          <CodeEditor
            value={rawJson}
            onChange={(next) => {
              setImportError(null);
              onRawJsonChange(next);
            }}
            language="json"
            ariaLabel="Source JSON editor"
            placeholder={t.sourcePlaceholder}
          />
        ) : parseError ? (
          <div className="flex h-full flex-col items-center justify-center gap-2.5 bg-[#FAFAFB] p-5 text-center dark:bg-[#0E1117]">
            <Braces className="h-6 w-6 text-rose-500/80 dark:text-rose-400" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#111318] dark:text-[#ECEFF4]">
                {t.sourceSyntaxTitle}
              </p>
              <p className="max-w-[260px] text-xs text-[#71717A] dark:text-[#8E96A4]">
                {t.sourceSyntaxDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onViewModeChange('raw')}
              className="rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#272A34] dark:bg-[#ECEFF4] dark:text-[#0B0D11] dark:hover:bg-white"
            >
              {t.openRawEditor}
            </button>
          </div>
        ) : viewMode === 'tree' ? (
          <JsonTreeView
            data={parsedData}
            onExtractPath={onExtractPath}
            nextStepCode={nextStepCode}
            nextStepNumber={nextStepNumber}
            contextLabel={t.sourceData}
            expandSignal={treeSignal}
          />
        ) : (
          <JsonTableView data={parsedData} />
        )}
      </div>
    </section>
  );
}
