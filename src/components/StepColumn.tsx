import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  ChevronRight,
  GripHorizontal,
  Loader2,
  Maximize2,
  PanelLeftClose,
  Power,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  formatDataSummaryLabel,
  formatFlowDeltaTitle,
  formatInsertFieldTitle,
  formatStepDataSourceHint,
} from '../i18n/translations';
import type {
  PathSegment,
  StepExecutionResult,
  TransformStep,
  ViewMode,
} from '../types/pipeline';
import { extractAvailableFields } from '../utils/fieldExtractor';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor';
import { DataPreviewPane } from './DataPreviewPane';

interface StepColumnProps {
  step: TransformStep;
  index: number;
  result: StepExecutionResult;
  isExecuting?: boolean;
  highlighted: boolean;
  onUpdate: (patch: Partial<TransformStep>) => void;
  onDelete: () => void;
  onExtractPath: (segments: PathSegment[]) => void;
  upstreamName: string;
  isFinalStep?: boolean;
  nextStepCode?: string | null;
  nextStepNumber?: number;
  onFullscreenJs?: () => void;
  onFullscreenJson?: () => void;
  columnRef: (el: HTMLElement | null) => void;
}

export function StepColumn({
  step,
  index,
  result,
  isExecuting = false,
  highlighted,
  onUpdate,
  onDelete,
  onExtractPath,
  upstreamName,
  isFinalStep = false,
  nextStepCode,
  nextStepNumber,
  onFullscreenJs,
  onFullscreenJson,
  columnRef,
}: StepColumnProps) {
  const { locale, t } = useI18n();
  const [draftCode, setDraftCode] = useState(step.code);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const containerBodyRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CodeEditorHandle>(null);
  const debounceTimerRef = useRef<number | null>(null);

  const availableFields = useMemo(
    () => extractAvailableFields(result.input, 12),
    [result.input]
  );

  useEffect(() => {
    setDraftCode(step.code);
    setIsDebouncing(false);
  }, [step.code]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleCodeChange = (nextCode: string) => {
    setDraftCode(nextCode);
    setIsDebouncing(true);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      onUpdate({ code: nextCode });
      setIsDebouncing(false);
    }, 300);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const bodyEl = containerBodyRef.current;
    if (!bodyEl) return;

    const rect = bodyEl.getBoundingClientRect();
    const onPointerMove = (moveEvt: PointerEvent) => {
      const relativeY = moveEvt.clientY - rect.top;
      const ratio = Math.min(0.75, Math.max(0.2, relativeY / rect.height));
      onUpdate({ splitRatio: ratio });
    };
    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const hasOwnError = Boolean(result.error && !result.upstreamError);
  const hasAnyError = Boolean(result.error);

  if (step.collapsed) {
    return (
      <section
        ref={columnRef}
        aria-label={`Step ${index + 1}: ${step.name} (collapsed)`}
        className={`studio-card flex h-full w-10 shrink-0 flex-col items-center justify-between rounded-xl py-2.5 transition-all duration-200 hover:border-black/15 dark:hover:border-white/15 ${
          hasOwnError ? 'studio-card-error' : highlighted ? 'studio-card-active' : ''
        } ${!step.enabled ? 'opacity-65' : ''}`}
      >
        <button
          type="button"
          onClick={() => onUpdate({ collapsed: false })}
          aria-label={`Expand step ${index + 1}: ${step.name}`}
          title={step.name || t.untitledStep}
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onUpdate({ collapsed: false })}
          className="flex flex-1 flex-col items-center justify-center gap-2 py-2 text-[#27272A] transition-colors hover:text-[#111318] dark:text-[#CBD5E1] dark:hover:text-white"
        >
          <span className="flex h-4.5 w-4.5 items-center justify-center rounded bg-[#111318] font-mono text-[10px] font-semibold text-white tabular-nums dark:bg-[#ECEFF4] dark:text-[#0B0D11]">
            {index + 1}
          </span>
          <span
            className={`writing-vertical-rl max-h-[220px] truncate text-[11.5px] font-medium ${
              locale === 'zh' ? 'tracking-[0.12em]' : 'rotate-180 tracking-wide'
            }`}
          >
            {step.name || t.untitledStep}
          </span>
        </button>

        <span
          className={`writing-vertical-rl rotate-180 font-mono text-[10.5px] font-medium tabular-nums ${
            hasAnyError
              ? 'text-rose-600 dark:text-rose-400'
              : !step.enabled
                ? 'text-[#A1A1AA] dark:text-[#64748B]'
                : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {formatDataSummaryLabel(result.outputSummary, locale)}
        </span>
      </section>
    );
  }

  const editorHeightPercent = Math.round(step.splitRatio * 100);
  const inputLabel = formatDataSummaryLabel(result.inputSummary, locale);
  const outputLabel = formatDataSummaryLabel(result.outputSummary, locale);

  return (
    <section
      ref={columnRef}
      aria-label={`Step ${index + 1}: ${step.name}`}
      className={`studio-card flex h-full min-w-[420px] flex-1 flex-col overflow-hidden rounded-xl transition-shadow duration-200 ${
        hasOwnError ? 'studio-card-error' : highlighted ? 'studio-card-active' : ''
      }`}
    >
      {/* Single Merged Ultra-Compact Header Bar (36px) */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-1.5 border-b border-black/[0.06] bg-white px-2.5 dark:border-white/[0.07] dark:bg-[#12151C]">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#111318] font-mono text-[10.5px] font-semibold text-white tabular-nums dark:bg-[#ECEFF4] dark:text-[#0B0D11]">
            {index + 1}
          </span>
          <input
            type="text"
            value={step.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            aria-label={`Step ${index + 1} name`}
            placeholder={t.stepNamePlaceholder}
            className={`min-w-0 flex-1 truncate rounded bg-transparent px-1 py-0.5 text-[12.5px] font-semibold tracking-[-0.01em] text-[#111318] outline-none transition-colors hover:bg-black/[0.035] focus:bg-black/[0.035] focus:ring-1 focus:ring-[#111318]/25 dark:text-[#ECEFF4] dark:hover:bg-white/[0.05] dark:focus:bg-white/[0.05] dark:focus:ring-emerald-400/40 ${
              !step.enabled ? 'text-[#A1A1AA] line-through dark:text-[#64748B]' : ''
            }`}
          />
        </div>

        {/* Inline Compact Flow Delta */}
        <div
          title={
            isFinalStep && !hasAnyError
              ? `${formatFlowDeltaTitle(result.inputSummary, result.outputSummary, upstreamName, locale)} · ${t.finalOutputTitle}`
              : formatFlowDeltaTitle(result.inputSummary, result.outputSummary, upstreamName, locale)
          }
          className="flex shrink-0 items-center gap-1 font-mono text-[10.5px] tabular-nums whitespace-nowrap"
        >
          <span className="text-[#94A3B8] dark:text-[#64748B]">{inputLabel}</span>
          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#475569]">
            →
          </span>
          {isExecuting || isDebouncing ? (
            <Loader2 className="h-3 w-3 animate-spin text-[#2563EB] dark:text-[#60A5FA]" />
          ) : hasAnyError ? (
            <span className="inline-flex items-center gap-0.5 font-medium text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-3 w-3" />
              <span>{result.upstreamError ? t.blocked : t.error}</span>
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1 ${
                step.enabled
                  ? 'font-medium text-emerald-700 dark:text-emerald-400'
                  : 'text-[#A1A1AA] dark:text-[#64748B]'
              }`}
            >
              <span>{outputLabel}</span>
              {isFinalStep && step.enabled && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"
                />
              )}
            </span>
          )}
        </div>

        <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-black/[0.08] dark:bg-white/[0.09]" />

        {/* Icon-Only Step Controls */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            aria-pressed={step.enabled}
            aria-label={`${step.enabled ? 'Disable' : 'Enable'} step ${index + 1}: ${step.name}`}
            title={step.enabled ? t.disableStepTitle : t.enableStepTitle}
            onClick={() => onUpdate({ enabled: !step.enabled })}
            className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 ${
              step.enabled
                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:hover:bg-emerald-500/25'
                : 'text-[#A1A1AA] hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#64748B] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4]'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onUpdate({ collapsed: true })}
            aria-label={`Collapse step ${index + 1}: ${step.name}`}
            title={t.collapseColumn}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.07] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete step ${index + 1}: ${step.name}`}
            title={t.deleteStepTitle}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-[#8E96A4] dark:hover:bg-rose-500/15 dark:hover:text-rose-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-500/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Resizable Split Body */}
      <div ref={containerBodyRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Top Pane: Slim Field Keycaps + ES6 Code Editor */}
        <div
          style={{ height: `${editorHeightPercent}%` }}
          className={`flex min-h-[112px] shrink-0 flex-col overflow-hidden ${
            !step.enabled ? 'opacity-55' : ''
          }`}
        >
          {availableFields.length > 0 && (
            <div
              role="group"
              aria-label={`Available fields for step ${index + 1}`}
              className="flex h-7 shrink-0 items-center gap-1.5 border-b border-black/[0.05] bg-[#FAFAFB] pl-2.5 pr-1.5 dark:border-white/[0.06] dark:bg-[#10131A]"
            >
              <span
                title={formatStepDataSourceHint(upstreamName, locale)}
                className="inline-flex shrink-0 items-center gap-0.5 rounded bg-black/[0.045] px-1.5 py-[1px] font-mono text-[10px] font-semibold text-[#52525B] dark:bg-white/[0.07] dark:text-[#9CA3AF]"
              >
                <Braces className="h-2.5 w-2.5 text-[#71717A] dark:text-[#8E96A4]" aria-hidden="true" />
                <span>data</span>
              </span>
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-18px),transparent)]">
                {availableFields.map((field) => (
                  <button
                    key={field.path}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editorRef.current?.insertAtCursor(field.path)}
                    aria-label={`Insert field ${field.path} into step ${index + 1}`}
                    title={formatInsertFieldTitle(field.path, field.kind, locale)}
                    className="inline-flex shrink-0 items-center rounded border border-black/[0.08] bg-white px-1.5 py-[1px] font-mono text-[10.5px] font-medium text-[#334155] transition-colors duration-100 hover:border-black/25 hover:text-[#111318] active:scale-[0.97] dark:border-white/[0.09] dark:bg-[#161B26] dark:text-[#CBD5E1] dark:hover:border-emerald-400/40 dark:hover:text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
                  >
                    {field.path}
                  </button>
                ))}
              </div>
              {onFullscreenJs && (
                <button
                  type="button"
                  onClick={onFullscreenJs}
                  aria-label={`Fullscreen JS script for step ${index + 1}: ${step.name}`}
                  title={t.fullscreen}
                  className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded text-[#71717A] transition-colors hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.08] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          <div className="relative min-h-0 flex-1 overflow-hidden">
            {availableFields.length === 0 && onFullscreenJs && (
              <button
                type="button"
                onClick={onFullscreenJs}
                aria-label={`Fullscreen JS script for step ${index + 1}: ${step.name}`}
                title={t.fullscreen}
                className="absolute right-2 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-md border border-black/[0.08] bg-white/90 text-[#71717A] shadow-[0_1px_2px_rgba(17,19,24,0.06)] transition-colors hover:border-black/20 hover:bg-white hover:text-[#111318] dark:border-white/[0.1] dark:bg-[#161B26]/90 dark:text-[#8E96A4] dark:hover:border-white/25 dark:hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
              >
                <Maximize2 className="h-3 w-3" />
              </button>
            )}
            <CodeEditor
              ref={editorRef}
              value={draftCode}
              onChange={handleCodeChange}
              language="js"
              ariaLabel={`ES6 transform code for step ${index + 1}: ${step.name}`}
              placeholder="return data;"
            />
          </div>
        </div>

        {/* Draggable Split Handle */}
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label={`Resize editor and output panes for step ${index + 1}`}
          onPointerDown={handleResizePointerDown}
          title={t.resizeHandleTitle}
          className="group flex h-2 shrink-0 cursor-row-resize select-none items-center justify-center border-y border-black/[0.06] bg-[#F6F6F5] transition-colors hover:bg-[#ECECE9] dark:border-white/[0.07] dark:bg-[#161A23] dark:hover:bg-[#1D222E]"
        >
          <GripHorizontal className="h-2.5 w-2.5 text-[#A1A1AA] transition-colors group-hover:text-[#52525B] dark:text-[#525A6B] dark:group-hover:text-[#9CA3AF]" />
        </div>

        {/* Bottom Pane: Real-time Output Preview */}
        <div className="flex min-h-[140px] flex-1 flex-col overflow-hidden">
          <DataPreviewPane
            data={result.output}
            error={result.error}
            upstreamError={result.upstreamError}
            viewMode={step.viewMode}
            onViewModeChange={(mode: ViewMode) => onUpdate({ viewMode: mode })}
            onExtractPath={onExtractPath}
            nextStepCode={nextStepCode}
            nextStepNumber={nextStepNumber}
            onFullscreen={onFullscreenJson}
            contextLabel={`Step ${index + 1}: ${step.name}`}
            fileStem={`step-${index + 1}-${step.name}`}
          />
        </div>
      </div>
    </section>
  );
}
