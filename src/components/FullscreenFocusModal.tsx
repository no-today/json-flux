import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  FoldVertical,
  ListTree,
  Loader2,
  Minimize2,
  Power,
  Table2,
  UnfoldVertical,
  Upload,
  WrapText,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import {
  formatDataSummaryLabel,
  formatImportInvalidJson,
  formatInsertFieldTitle,
  formatStepDataSourceHint,
  localizeSystemError,
} from '../i18n/translations';
import type {
  DataSummary,
  PathSegment,
  SourceViewMode,
  StepExecutionResult,
  TransformStep,
  ViewMode,
} from '../types/pipeline';
import { extractAvailableFields } from '../utils/fieldExtractor';
import {
  formatJsonString,
  minifyJsonString,
  safeJsonStringify,
} from '../utils/pipelineEngine';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor';
import { JsonTableView } from './JsonTableView';
import { JsonTreeView, type TreeExpandSignal } from './JsonTreeView';

export type FullscreenTarget =
  | { kind: 'source' }
  | { kind: 'step-js'; stepId: string }
  | { kind: 'step-json'; stepId: string };

interface FullscreenFocusModalProps {
  target: FullscreenTarget | null;
  onChangeTarget: (next: FullscreenTarget | null) => void;
  // Source props
  sourceJson: string;
  sourceData: unknown;
  sourceError: string | null;
  sourceSummary: DataSummary;
  sourceViewMode: SourceViewMode;
  onSourceJsonChange: (next: string) => void;
  onSourceViewModeChange: (mode: SourceViewMode) => void;
  onExtractFromSource: (segments: PathSegment[]) => void;
  // Steps props
  steps: TransformStep[];
  results: StepExecutionResult[];
  runningStepId: string | null;
  onUpdateStep: (stepId: string, patch: Partial<TransformStep>) => void;
  onExtractFromStep: (stepIndex: number, baseData: unknown, segments: PathSegment[]) => void;
}

export function FullscreenFocusModal({
  target,
  onChangeTarget,
  sourceJson,
  sourceData,
  sourceError,
  sourceSummary,
  sourceViewMode,
  onSourceJsonChange,
  onSourceViewModeChange,
  onExtractFromSource,
  steps,
  results,
  runningStepId,
  onUpdateStep,
  onExtractFromStep,
}: FullscreenFocusModalProps) {
  const { locale, t } = useI18n();
  const [treeSignal, setTreeSignal] = useState<TreeExpandSignal>({ mode: 'default', version: 0 });
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsEditorRef = useRef<CodeEditorHandle>(null);
  const debounceRef = useRef<number | null>(null);
  const tabGroupId = useId();

  const stepIndex =
    target && target.kind !== 'source'
      ? steps.findIndex((s) => s.id === target.stepId)
      : -1;
  const activeStep = stepIndex >= 0 ? steps[stepIndex] : null;
  const activeResult = stepIndex >= 0 ? results[stepIndex] : null;

  const [draftJs, setDraftJs] = useState<string>(activeStep?.code ?? '');
  const [isDebouncing, setIsDebouncing] = useState(false);

  // Sync JS draft whenever switching target or external step code changes
  useEffect(() => {
    if (activeStep) {
      setDraftJs(activeStep.code);
      setIsDebouncing(false);
    }
  }, [activeStep?.id, activeStep?.code]);

  // Auto-close if active step was deleted while open
  useEffect(() => {
    if (target && target.kind !== 'source' && !activeStep) {
      onChangeTarget(null);
    }
  }, [target, activeStep, onChangeTarget]);

  // Esc key closes fullscreen cleanly
  useEffect(() => {
    if (!target) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onChangeTarget(null);
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [target, onChangeTarget]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const availableFields = useMemo(
    () => (activeResult ? extractAvailableFields(activeResult.input, 16) : []),
    [activeResult]
  );

  const stepRawJson = useMemo(
    () => (activeResult ? safeJsonStringify(activeResult.output, 2) : ''),
    [activeResult]
  );

  const handleJsChange = (nextCode: string) => {
    if (!activeStep) return;
    setDraftJs(nextCode);
    setIsDebouncing(true);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    const targetId = activeStep.id;
    debounceRef.current = window.setTimeout(() => {
      onUpdateStep(targetId, { code: nextCode });
      setIsDebouncing(false);
    }, 300);
  };

  const handleCopyText = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const handleDownloadJson = (content: string, stem: string) => {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${stem.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'output'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSourceFormat = () => {
    const { result, error } = formatJsonString(sourceJson);
    if (!error) {
      onSourceJsonChange(result);
      setImportError(null);
    }
  };

  const handleSourceMinify = () => {
    const { result, error } = minifyJsonString(sourceJson);
    if (!error) {
      onSourceJsonChange(result);
      setImportError(null);
    }
  };

  const handleSourceFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      try {
        const parsed = JSON.parse(content);
        onSourceJsonChange(JSON.stringify(parsed, null, 2));
        setImportError(null);
      } catch {
        onSourceJsonChange(content);
        onSourceViewModeChange('raw');
        setImportError(formatImportInvalidJson(file.name, locale));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const viewTabs: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
    { id: 'tree', label: t.viewTree, icon: <ListTree className="h-3.5 w-3.5" /> },
    { id: 'table', label: t.viewTable, icon: <Table2 className="h-3.5 w-3.5" /> },
    { id: 'raw', label: t.viewRawJson, icon: <Code2 className="h-3.5 w-3.5" /> },
  ];

  const isSource = target?.kind === 'source';
  const isStepJs = target?.kind === 'step-js' && Boolean(activeStep && activeResult);
  const isStepJson = target?.kind === 'step-json' && Boolean(activeStep && activeResult);

  const localizedSourceError = localizeSystemError(sourceError, locale);
  const localizedStepError = activeResult
    ? localizeSystemError(activeResult.error, locale)
    : null;

  const isSourceTreeExpandable =
    isSource &&
    sourceViewMode === 'tree' &&
    !sourceError &&
    sourceData !== null &&
    typeof sourceData === 'object';

  const isStepTreeExpandable =
    isStepJson &&
    activeStep?.viewMode === 'tree' &&
    !localizedStepError &&
    activeResult?.output !== null &&
    typeof activeResult?.output === 'object';

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t.fullscreen}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/28 p-2.5 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onChangeTarget(null);
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 5 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-black/[0.1] bg-white shadow-[0_28px_72px_-16px_rgba(17,19,24,0.28)]"
          >
            {/* Unified Compact Fullscreen Top Bar (40px) */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white px-3">
              {/* Left Identity */}
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {isSource ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#111318]/[0.06] text-[#111318]"
                    >
                      <Database className="h-3 w-3" />
                    </span>
                    <span className="truncate text-[13px] font-semibold text-[#111318]">
                      {t.sourceData}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-medium tabular-nums ${
                        sourceError ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatDataSummaryLabel(sourceSummary, locale)}
                    </span>
                  </>
                ) : activeStep && activeResult ? (
                  <>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#111318] font-mono text-[10.5px] font-semibold text-white tabular-nums">
                      {stepIndex + 1}
                    </span>
                    <input
                      type="text"
                      value={activeStep.name}
                      onChange={(e) => onUpdateStep(activeStep.id, { name: e.target.value })}
                      aria-label={`Step ${stepIndex + 1} name`}
                      placeholder={t.stepNamePlaceholder}
                      className="min-w-0 max-w-[260px] truncate rounded bg-transparent px-1 py-0.5 text-[13px] font-semibold text-[#111318] outline-none hover:bg-black/[0.04] focus:bg-black/[0.04] focus:ring-1 focus:ring-[#111318]/25"
                    />

                    {/* Instant JS <-> JSON Focus Mode Switcher */}
                    <div
                      role="group"
                      aria-label="Focus pane mode"
                      className="inline-flex items-center gap-0.5 rounded-md border border-black/[0.05] bg-[#F1F1EF] p-0.5 shrink-0"
                    >
                      {(
                        [
                          { kind: 'step-js', label: t.jsLabel },
                          { kind: 'step-json', label: t.jsonLabel },
                        ] as const
                      ).map((mode) => {
                        const active = target.kind === mode.kind;
                        return (
                          <button
                            key={mode.kind}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              onChangeTarget({ kind: mode.kind, stepId: activeStep.id })
                            }
                            className={`relative rounded-[5px] px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              active ? 'text-[#111318]' : 'text-[#71717A] hover:text-[#111318]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId={`fs-step-mode-${tabGroupId}`}
                                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                                className="absolute inset-0 rounded-[5px] bg-white shadow-[0_1px_2px_rgba(17,19,24,0.08)]"
                              />
                            )}
                            <span className="relative z-10">{mode.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Live Flow Delta */}
                    <div className="hidden items-center gap-1 font-mono text-[11px] tabular-nums sm:flex">
                      <span className="text-[#94A3B8]">
                        {formatDataSummaryLabel(activeResult.inputSummary, locale)}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        →
                      </span>
                      {runningStepId === activeStep.id || isDebouncing ? (
                        <Loader2 className="h-3 w-3 animate-spin text-[#2563EB]" />
                      ) : activeResult.error ? (
                        <span className="inline-flex items-center gap-0.5 font-medium text-rose-600">
                          <AlertCircle className="h-3 w-3" />
                          <span>{activeResult.upstreamError ? t.blocked : t.error}</span>
                        </span>
                      ) : (
                        <span
                          className={
                            activeStep.enabled
                              ? 'font-medium text-emerald-700'
                              : 'text-[#A1A1AA]'
                          }
                        >
                          {formatDataSummaryLabel(activeResult.outputSummary, locale)}
                        </span>
                      )}
                    </div>
                  </>
                ) : null}
              </div>

              {/* Right Contextual Icon Controls + Exit Fullscreen */}
              <div className="flex shrink-0 items-center gap-1">
                {isSource && (
                  <>
                    <div
                      role="group"
                      aria-label="Fullscreen Source view mode"
                      className="inline-flex items-center gap-0.5 rounded-md border border-black/[0.04] bg-[#F1F1EF] p-0.5"
                    >
                      {viewTabs.map((tab) => {
                        const active = sourceViewMode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            aria-pressed={active}
                            aria-label={tab.label}
                            title={tab.label}
                            onClick={() => onSourceViewModeChange(tab.id)}
                            className={`relative inline-flex h-6 w-6 items-center justify-center rounded-[5px] transition-colors ${
                              active ? 'text-[#111318]' : 'text-[#71717A] hover:text-[#111318]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId={`fs-source-tab-${tabGroupId}`}
                                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                                className="absolute inset-0 rounded-[5px] bg-white shadow-[0_1px_2px_rgba(17,19,24,0.08)]"
                              />
                            )}
                            <span className="relative z-10">{tab.icon}</span>
                          </button>
                        );
                      })}
                    </div>

                    <span aria-hidden="true" className="h-3.5 w-px bg-black/[0.08]" />

                    {isSourceTreeExpandable && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setTreeSignal((s) => ({ mode: 'expand', version: s.version + 1 }))
                          }
                          aria-label={t.expandAll}
                          title={t.expandAll}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                        >
                          <UnfoldVertical className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setTreeSignal((s) => ({ mode: 'collapse', version: s.version + 1 }))
                          }
                          aria-label={t.collapseAll}
                          title={t.collapseAll}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                        >
                          <FoldVertical className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {sourceViewMode === 'raw' && (
                      <>
                        <button
                          type="button"
                          onClick={handleSourceFormat}
                          disabled={Boolean(sourceError)}
                          title={t.formatTitle}
                          aria-label={t.format}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40"
                        >
                          <WrapText className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleSourceMinify}
                          disabled={Boolean(sourceError)}
                          title={t.minifyTitle}
                          aria-label={t.minify}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40"
                        >
                          <Minimize2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title={t.importTitle}
                      aria-label={t.import}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(sourceJson)}
                      title={copied ? t.copied : t.copyJsonTitle}
                      aria-label={t.copyJsonTitle}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleSourceFileImport}
                      className="hidden"
                    />
                  </>
                )}

                {isStepJs && activeStep && (
                  <>
                    <button
                      type="button"
                      aria-pressed={activeStep.enabled}
                      title={activeStep.enabled ? t.disableStepTitle : t.enableStepTitle}
                      aria-label={activeStep.enabled ? t.disableStepTitle : t.enableStepTitle}
                      onClick={() =>
                        onUpdateStep(activeStep.id, { enabled: !activeStep.enabled })
                      }
                      className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                        activeStep.enabled
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80'
                          : 'text-[#A1A1AA] hover:bg-black/[0.05] hover:text-[#111318]'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(draftJs)}
                      title={copied ? t.copied : t.copy}
                      aria-label={t.copy}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </>
                )}

                {isStepJson && activeStep && activeResult && (
                  <>
                    <div
                      role="group"
                      aria-label="Fullscreen Output view mode"
                      className="inline-flex items-center gap-0.5 rounded-md border border-black/[0.04] bg-[#F1F1EF] p-0.5"
                    >
                      {viewTabs.map((tab) => {
                        const active = activeStep.viewMode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            aria-pressed={active}
                            aria-label={tab.label}
                            title={tab.label}
                            onClick={() => onUpdateStep(activeStep.id, { viewMode: tab.id })}
                            className={`relative inline-flex h-6 w-6 items-center justify-center rounded-[5px] transition-colors ${
                              active ? 'text-[#111318]' : 'text-[#71717A] hover:text-[#111318]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId={`fs-out-tab-${tabGroupId}`}
                                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                                className="absolute inset-0 rounded-[5px] bg-white shadow-[0_1px_2px_rgba(17,19,24,0.08)]"
                              />
                            )}
                            <span className="relative z-10">{tab.icon}</span>
                          </button>
                        );
                      })}
                    </div>

                    <span aria-hidden="true" className="h-3.5 w-px bg-black/[0.08]" />

                    {isStepTreeExpandable && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setTreeSignal((s) => ({ mode: 'expand', version: s.version + 1 }))
                          }
                          aria-label={t.expandAll}
                          title={t.expandAll}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                        >
                          <UnfoldVertical className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setTreeSignal((s) => ({ mode: 'collapse', version: s.version + 1 }))
                          }
                          aria-label={t.collapseAll}
                          title={t.collapseAll}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318]"
                        >
                          <FoldVertical className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      disabled={Boolean(activeResult.error)}
                      onClick={() => handleCopyText(stepRawJson)}
                      title={copied ? t.copied : t.copyJsonTitle}
                      aria-label={t.copyJsonTitle}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(activeResult.error)}
                      onClick={() =>
                        handleDownloadJson(stepRawJson, `step-${stepIndex + 1}-${activeStep.name}`)
                      }
                      title={t.downloadJsonTitle}
                      aria-label={t.downloadJsonTitle}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-black/[0.05] hover:text-[#111318] disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-black/[0.08]" />

                <button
                  type="button"
                  onClick={() => onChangeTarget(null)}
                  aria-label={t.exitFullscreen}
                  title={t.exitFullscreen}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#111318] text-white transition-colors hover:bg-[#272A34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318]"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Source Inline Parse Error */}
            {isSource && (localizedSourceError || importError) && (
              <div
                role="alert"
                className="flex items-start gap-2 border-b border-rose-500/20 bg-rose-50 px-3 py-1.5 text-xs text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                <div className="min-w-0 flex-1 font-mono text-[11px] leading-snug">
                  {importError ?? localizedSourceError}
                </div>
              </div>
            )}

            {/* Step JS Smart Field Chips Bar */}
            {isStepJs && activeStep && availableFields.length > 0 && (
              <div
                role="group"
                aria-label={`Fullscreen available fields for step ${stepIndex + 1}`}
                className="flex h-8 shrink-0 items-center gap-1.5 border-b border-black/[0.06] bg-[#FAFAFB] px-3"
              >
                <span
                  title={formatStepDataSourceHint(
                    stepIndex === 0
                      ? t.sourceData
                      : steps[stepIndex - 1]?.name || `${t.untitledStep} ${stepIndex}`,
                    locale
                  )}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded bg-black/[0.045] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#52525B]"
                >
                  <Braces className="h-3 w-3 text-[#71717A]" aria-hidden="true" />
                  <span>data</span>
                </span>
                <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                  {availableFields.map((field) => (
                    <button
                      key={field.path}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => jsEditorRef.current?.insertAtCursor(field.path)}
                      title={formatInsertFieldTitle(field.path, field.kind, locale)}
                      className="inline-flex shrink-0 items-center rounded border border-black/[0.08] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#334155] transition-colors hover:border-black/25 hover:text-[#111318] whitespace-nowrap"
                    >
                      {field.path}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Main Fullscreen Content Surface */}
            <div className="min-h-0 flex-1 overflow-hidden">
              {isSource &&
                (sourceViewMode === 'raw' ? (
                  <CodeEditor
                    value={sourceJson}
                    onChange={(next) => {
                      setImportError(null);
                      onSourceJsonChange(next);
                    }}
                    language="json"
                    ariaLabel="Fullscreen Source JSON editor"
                    placeholder={t.sourcePlaceholder}
                  />
                ) : sourceError ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2.5 bg-[#FAFAFB] p-6 text-center">
                    <Braces className="h-7 w-7 text-rose-500/80" />
                    <p className="text-xs font-semibold text-[#111318]">{t.sourceSyntaxTitle}</p>
                    <p className="text-xs text-[#71717A]">{t.sourceSyntaxDesc}</p>
                    <button
                      type="button"
                      onClick={() => onSourceViewModeChange('raw')}
                      className="rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#272A34]"
                    >
                      {t.openRawEditor}
                    </button>
                  </div>
                ) : sourceViewMode === 'tree' ? (
                  <JsonTreeView
                    data={sourceData}
                    onExtractPath={(segs) => {
                      onChangeTarget(null);
                      onExtractFromSource(segs);
                    }}
                    nextStepCode={steps[0]?.code ?? null}
                    nextStepNumber={steps[0] ? 1 : undefined}
                    contextLabel={t.sourceData}
                    expandSignal={treeSignal}
                  />
                ) : (
                  <JsonTableView data={sourceData} />
                ))}

              {isStepJs && activeStep && (
                <CodeEditor
                  ref={jsEditorRef}
                  value={draftJs}
                  onChange={handleJsChange}
                  language="js"
                  ariaLabel={`Fullscreen ES6 transform code for step ${stepIndex + 1}`}
                  placeholder="return data;"
                />
              )}

              {isStepJson && activeStep && activeResult && (
                localizedStepError ? (
                  <div
                    role="alert"
                    className="flex h-full flex-col justify-start overflow-auto bg-[#FAFAFB] p-5"
                  >
                    <div
                      className={`max-w-2xl rounded-xl border p-4 ${
                        activeResult.upstreamError
                          ? 'border-amber-500/25 bg-amber-50/90 text-amber-950'
                          : 'border-rose-500/25 bg-rose-50/90 text-rose-950'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            activeResult.upstreamError ? 'text-amber-600' : 'text-rose-600'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold">
                            {activeResult.upstreamError
                              ? t.upstreamErrorTitle
                              : t.executionErrorTitle}
                          </p>
                          <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed opacity-90">
                            {localizedStepError}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : activeStep.viewMode === 'tree' ? (
                  <JsonTreeView
                    data={activeResult.output}
                    onExtractPath={(segs) => {
                      onChangeTarget(null);
                      onExtractFromStep(stepIndex, activeResult.output, segs);
                    }}
                    nextStepCode={steps[stepIndex + 1]?.code ?? null}
                    nextStepNumber={steps[stepIndex + 1] ? stepIndex + 2 : undefined}
                    contextLabel={`Step ${stepIndex + 1}: ${activeStep.name}`}
                    expandSignal={treeSignal}
                  />
                ) : activeStep.viewMode === 'table' ? (
                  <JsonTableView data={activeResult.output} />
                ) : (
                  <CodeEditor
                    value={stepRawJson}
                    language="json"
                    readOnly
                    ariaLabel={`Fullscreen Raw JSON output for Step ${stepIndex + 1}`}
                  />
                )
              )}
            </div>

            {/* Live Bottom Error Strip when editing JS in Fullscreen */}
            {isStepJs && localizedStepError && (
              <div
                role="alert"
                className="flex shrink-0 items-center gap-2 border-t border-rose-500/20 bg-rose-50 px-3 py-2 text-xs text-rose-900"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                <span className="truncate font-mono text-[11.5px]">{localizedStepError}</span>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
