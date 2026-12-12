import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AddStepColumn } from './components/AddStepColumn';
import { ExportCodeModal } from './components/ExportCodeModal';
import { FullscreenFocusModal, type FullscreenTarget } from './components/FullscreenFocusModal';
import { Header } from './components/Header';
import { SourceColumn } from './components/SourceColumn';
import { StepColumn } from './components/StepColumn';
import { createDemoSteps, DEMO_SOURCE_JSON } from './data/demoPipeline';
import { useI18n } from './i18n/I18nContext';
import {
  DEMO_STEP_TITLES,
  formatAlreadyExtractedToast,
  formatDeletedStepToast,
  formatInsertedStepToast,
  formatLargeFileLoadedToast,
  formatLoadedSharedToast,
  type Locale,
} from './i18n/translations';
import type {
  PathSegment,
  PresetType,
  SourceViewMode,
  StepExecutionResult,
  TransformStep,
} from './types/pipeline';
import {
  convertToCsv,
  generateExportedEs6Code,
  getPresetTemplate,
} from './utils/codeExporter';
import { findExistingExtractedStep, generateExtractCode } from './utils/pathExtractor';
import { evaluatePipelineWithCache, type StepCacheMap } from './utils/pipelineCache';
import {
  parseJsonSource,
  safeJsonStringify,
  summarizeData,
} from './utils/pipelineEngine';
import { decodePipelineFromHash, encodePipelineToHash } from './utils/pipelineShare';
import {
  formatByteSize,
  getPipelineTimeoutMs,
  shouldPersistSourceToStorage,
} from './utils/largeDataGuard';
import {
  DEFAULT_EXECUTION_TIMEOUT_MS,
  WorkerSandboxEngine,
} from './utils/workerSandbox';

const STORAGE_KEY = 'jsonflux:workspace:v1';
const LEGACY_STORAGE_KEYS = ['jsonlane:workspace:v1', 'jsonpipe:workspace:v1'];

interface StoredWorkspace {
  sourceJson: string;
  steps: TransformStep[];
}

function loadInitialWorkspace(): StoredWorkspace {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      LEGACY_STORAGE_KEYS.map((k) => window.localStorage.getItem(k)).find(Boolean);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;
      if (Array.isArray(parsed.steps)) {
        return {
          sourceJson: typeof parsed.sourceJson === 'string' ? parsed.sourceJson : DEMO_SOURCE_JSON,
          steps: parsed.steps,
        };
      }
    }
  } catch {
    // Ignore corrupted storage and fall back to demo
  }
  return {
    sourceJson: DEMO_SOURCE_JSON,
    steps: createDemoSteps(),
  };
}

function createStepId(): string {
  return `step-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function buildPendingResult(stepId: string, input: unknown, hasUpstreamError: boolean): StepExecutionResult {
  return {
    stepId,
    input: hasUpstreamError ? undefined : input,
    output: undefined,
    error: hasUpstreamError ? 'Blocked by an error in an earlier step.' : null,
    upstreamError: hasUpstreamError,
    passedThrough: false,
    inputSummary: summarizeData(input, hasUpstreamError),
    outputSummary: summarizeData(undefined, hasUpstreamError),
  };
}

const LEGACY_DEMO_TITLES: Record<string, string[]> = {
  'step-extract-orders': ['Extract Orders', '提取全部订单', '提取订单'],
  'step-completed-revenue': ['Filter Completed & Sum', 'Filter & Sum', '过滤已完成并汇总', '过滤汇总'],
};

function localizeDemoStepTitles(steps: TransformStep[], targetLocale: Locale): TransformStep[] {
  return steps.map((step) => {
    const mapping = DEMO_STEP_TITLES[step.id];
    if (!mapping) return step;
    const known = LEGACY_DEMO_TITLES[step.id] ?? [mapping.en, mapping.zh];
    if (known.includes(step.name)) {
      return { ...step, name: mapping[targetLocale] };
    }
    return step;
  });
}

export default function App() {
  const { locale, t } = useI18n();
  const initial = useMemo(() => loadInitialWorkspace(), []);

  const [sourceJson, setSourceJson] = useState<string>(initial.sourceJson);
  const [sourceViewMode, setSourceViewMode] = useState<SourceViewMode>('tree');
  const [sourceCollapsed, setSourceCollapsed] = useState<boolean>(false);
  const [steps, setSteps] = useState<TransformStep[]>(() =>
    localizeDemoStepTitles(initial.steps, locale)
  );

  const [results, setResults] = useState<StepExecutionResult[]>([]);
  const [runningStepId, setRunningStepId] = useState<string | null>(null);
  const [activeColumnId, setActiveColumnId] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [fullscreenTarget, setFullscreenTarget] = useState<FullscreenTarget | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    onUndo?: () => void;
  } | null>(null);

  const columnRefs = useRef<Map<string, HTMLElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const sandboxRef = useRef<WorkerSandboxEngine | null>(null);
  const stepCacheRef = useRef<StepCacheMap>(new Map());
  const runVersionRef = useRef<number>(0);
  const localeRef = useRef<Locale>(locale);
  localeRef.current = locale;

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    setToast({ message, onUndo });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(
      () => {
        setToast(null);
      },
      onUndo ? 4500 : 2600
    );
  }, []);

  const handleLocaleChange = useCallback((nextLocale: Locale) => {
    setSteps((prev) => localizeDemoStepTitles(prev, nextLocale));
  }, []);

  // Initialize and cleanly dispose the inline Blob Web Worker sandbox
  useEffect(() => {
    const engine = new WorkerSandboxEngine();
    sandboxRef.current = engine;
    return () => {
      engine.dispose();
      sandboxRef.current = null;
    };
  }, []);

  // Hydrate shared pipeline steps from URL Hash on initial load and hashchange (never touches sourceJson)
  useEffect(() => {
    let active = true;
    const applyHash = async () => {
      const hash = window.location.hash;
      if (!hash.startsWith('#pipe=')) return;
      const decodedSteps = await decodePipelineFromHash(hash);
      if (!active || !decodedSteps) return;
      stepCacheRef.current.clear();
      setSteps(decodedSteps);
      showToast(formatLoadedSharedToast(decodedSteps.length, localeRef.current));
    };

    void applyHash();
    const onHashChange = () => {
      void applyHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      active = false;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [showToast]);

  // Persist workspace locally (100% offline), skipping huge source payloads (>1.5MB) to prevent main-thread freeze
  useEffect(() => {
    try {
      const payload: Partial<StoredWorkspace> = shouldPersistSourceToStorage(sourceJson)
        ? { sourceJson, steps }
        : { steps };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [sourceJson, steps]);

  const { data: sourceData, error: sourceError } = useMemo(
    () => parseJsonSource(sourceJson),
    [sourceJson]
  );

  const sourceSummary = useMemo(
    () => summarizeData(sourceData, Boolean(sourceError)),
    [sourceData, sourceError]
  );

  // Evaluate pipeline asynchronously in sandboxed Web Worker with 1.5s timeout and per-step result cache
  useEffect(() => {
    const engine = sandboxRef.current ?? new WorkerSandboxEngine();
    sandboxRef.current = engine;

    const myVersion = ++runVersionRef.current;
    engine.abortCurrent();

    const isCancelled = () => runVersionRef.current !== myVersion;

    const run = async () => {
      const outcome = await evaluatePipelineWithCache({
        sourceData,
        sourceError,
        steps,
        cache: stepCacheRef.current,
        timeoutMs: getPipelineTimeoutMs(sourceJson.length, DEFAULT_EXECUTION_TIMEOUT_MS),
        executor: (code, input, timeoutMs) => engine.execute(code, input, timeoutMs),
        isCancelled,
        onStepStart: (stepId) => {
          if (!isCancelled()) {
            setRunningStepId(stepId);
          }
        },
        onStepComplete: (_stepId, partial) => {
          if (!isCancelled()) {
            setResults((prev) => {
              const merged = steps.map((s, idx) => {
                if (partial[idx]) return partial[idx];
                const existing = prev.find((r) => r.stepId === s.id);
                if (existing) return existing;
                const upstream = idx === 0 ? sourceData : partial[idx - 1]?.output;
                return buildPendingResult(s.id, upstream, Boolean(sourceError));
              });
              return merged;
            });
          }
        },
      });

      if (!isCancelled() && !outcome.cancelled) {
        setRunningStepId(null);
        setResults(outcome.results);
      }
    };

    void run();

    return () => {
      if (runVersionRef.current === myVersion) {
        runVersionRef.current += 1;
        engine.abortCurrent();
      }
    };
  }, [sourceData, sourceError, sourceJson.length, steps]);

  // Align results array 1:1 with steps even before first async tick finishes
  const alignedResults = useMemo(() => {
    const byId = new Map(results.map((r) => [r.stepId, r]));
    return steps.map((step, idx) => {
      const found = byId.get(step.id);
      if (found) return found;
      const cached = stepCacheRef.current.get(step.id);
      if (cached) return cached.result;
      const upstreamInput =
        idx === 0 ? sourceData : byId.get(steps[idx - 1].id)?.output;
      return buildPendingResult(step.id, upstreamInput, Boolean(sourceError));
    });
  }, [results, steps, sourceData, sourceError]);

  const exportedEs6Code = useMemo(() => generateExportedEs6Code(steps), [steps]);

  const finalOutput = useMemo(() => {
    if (alignedResults.length > 0) {
      const last = alignedResults[alignedResults.length - 1];
      return last.error ? undefined : last.output;
    }
    return sourceError ? undefined : sourceData;
  }, [alignedResults, sourceData, sourceError]);

  const focusColumn = useCallback((columnId: string) => {
    if (columnId === 'source') {
      setSourceCollapsed(false);
    } else {
      setSteps((prev) =>
        prev.map((s) => (s.id === columnId && s.collapsed ? { ...s, collapsed: false } : s))
      );
    }

    setActiveColumnId(columnId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setActiveColumnId((curr) => (curr === columnId ? null : curr));
    }, 1400);

    requestAnimationFrame(() => {
      const el = columnRefs.current.get(columnId);
      el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
  }, []);

  const handleUpdateStep = useCallback((stepId: string, patch: Partial<TransformStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, ...patch } : s)));
  }, []);

  const handleDeleteStep = useCallback(
    (stepId: string, silent = false) => {
      const removedIndex = steps.findIndex((s) => s.id === stepId);
      const removedStep = removedIndex >= 0 ? steps[removedIndex] : null;
      stepCacheRef.current.delete(stepId);
      setSteps((prev) => prev.filter((s) => s.id !== stepId));

      if (!silent && removedStep) {
        showToast(formatDeletedStepToast(removedStep.name || t.untitledStep, locale), () => {
          setSteps((prev) => {
            if (prev.some((s) => s.id === removedStep.id)) return prev;
            const next = [...prev];
            const idx = Math.min(removedIndex, next.length);
            next.splice(idx, 0, removedStep);
            return next;
          });
          showToast(t.toastUndone);
          requestAnimationFrame(() => focusColumn(removedStep.id));
        });
      }
    },
    [focusColumn, locale, showToast, steps, t.toastUndone, t.untitledStep]
  );

  const handleInsertExtractedStep = useCallback(
    (insertAfterIndex: number, baseData: unknown, segments: PathSegment[]) => {
      const { stepName, code } = generateExtractCode(baseData, segments, locale);

      // Deduplicate: if the immediate next step already extracts this exact path, jump to it instead of duplicating
      const existing = findExistingExtractedStep(steps, insertAfterIndex, code);
      if (existing) {
        showToast(
          formatAlreadyExtractedToast(
            existing.stepNumber,
            existing.step.name || t.untitledStep,
            locale
          )
        );
        requestAnimationFrame(() => focusColumn(existing.step.id));
        return;
      }

      const newStep: TransformStep = {
        id: createStepId(),
        name: stepName,
        code,
        enabled: true,
        collapsed: false,
        viewMode: 'tree',
        splitRatio: 0.36,
      };

      setSteps((prev) => {
        const next = [...prev];
        next.splice(insertAfterIndex + 1, 0, newStep);
        return next;
      });

      showToast(formatInsertedStepToast(stepName, locale), () => {
        stepCacheRef.current.delete(newStep.id);
        setSteps((prev) => prev.filter((s) => s.id !== newStep.id));
        showToast(t.toastUndone);
      });
      requestAnimationFrame(() => focusColumn(newStep.id));
    },
    [focusColumn, locale, showToast, steps, t.toastUndone, t.untitledStep]
  );

  const handleAddPreset = useCallback(
    (preset: PresetType) => {
      const sampleInput =
        alignedResults.length > 0 && !alignedResults[alignedResults.length - 1].error
          ? alignedResults[alignedResults.length - 1].output
          : sourceData;

      const template = getPresetTemplate(preset, sampleInput, locale);
      const newStep: TransformStep = {
        id: createStepId(),
        name: template.name,
        code: template.code,
        enabled: true,
        collapsed: false,
        viewMode: 'tree',
        splitRatio: 0.4,
      };

      setSteps((prev) => [...prev, newStep]);
      requestAnimationFrame(() => focusColumn(newStep.id));
    },
    [alignedResults, sourceData, focusColumn, locale]
  );

  const handleSharePipeline = useCallback(async () => {
    try {
      const hash = await encodePipelineToHash(steps);
      const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
      window.history.replaceState(null, '', shareUrl);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      showToast(t.toastShareCopied);
    } catch {
      showToast(t.toastShareFailed);
    }
  }, [steps, showToast, t.toastShareCopied, t.toastShareFailed]);

  const handleExportFinalJson = useCallback(() => {
    if (finalOutput === undefined) {
      showToast(t.toastFixBeforeJson);
      return;
    }
    downloadFile(
      safeJsonStringify(finalOutput, 2),
      'jsonflux-output.json',
      'application/json;charset=utf-8'
    );
    showToast(t.toastDownloadedJson);
  }, [finalOutput, showToast, t.toastDownloadedJson, t.toastFixBeforeJson]);

  const handleExportFinalCsv = useCallback(() => {
    if (finalOutput === undefined) {
      showToast(t.toastFixBeforeCsv);
      return;
    }
    const csv = convertToCsv(finalOutput);
    if (csv === null) {
      showToast(t.toastCannotExportCsv);
      return;
    }
    downloadFile(csv, 'jsonflux-output.csv', 'text/csv;charset=utf-8');
    showToast(t.toastDownloadedCsv);
  }, [finalOutput, showToast, t.toastCannotExportCsv, t.toastDownloadedCsv, t.toastFixBeforeCsv]);

  const handleResetDemo = useCallback(() => {
    stepCacheRef.current.clear();
    setSourceJson(DEMO_SOURCE_JSON);
    setSourceViewMode('tree');
    setSourceCollapsed(false);
    setSteps(localizeDemoStepTitles(createDemoSteps(), locale));
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      LEGACY_STORAGE_KEYS.forEach((k) => window.localStorage.removeItem(k));
      if (window.location.hash.startsWith('#pipe=')) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      }
    } catch {
      // Ignore storage/history errors
    }
    showToast(t.toastResetDemo);
    focusColumn('source');
  }, [focusColumn, locale, showToast, t.toastResetDemo]);

  const registerColumnRef = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) {
        columnRefs.current.set(id, el);
      } else {
        columnRefs.current.delete(id);
      }
    },
    []
  );

  const handleLargeFileLoaded = useCallback(
    (bytes: number) => {
      showToast(formatLargeFileLoadedToast(formatByteSize(bytes), localeRef.current));
    },
    [showToast]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="studio-canvas flex h-screen w-screen flex-col overflow-hidden text-[#111318] dark:text-[#ECEFF4]">
        <Header
          sourceSummary={sourceSummary}
          sourceHasError={Boolean(sourceError)}
          steps={steps}
          results={alignedResults}
          activeColumnId={activeColumnId}
          onSelectColumn={focusColumn}
          onOpenExportCode={() => setExportModalOpen(true)}
          onSharePipeline={() => void handleSharePipeline()}
          onExportFinalJson={handleExportFinalJson}
          onExportFinalCsv={handleExportFinalCsv}
          onResetDemo={handleResetDemo}
          onLocaleChange={handleLocaleChange}
        />

        {/* Horizontal Multi-Column Pipeline Canvas + Fixed Right Add-Step Rail */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main
            aria-label={t.workspaceAria}
            className="flex min-h-0 min-w-0 flex-1 items-stretch gap-1 overflow-x-auto overflow-y-hidden p-2.5"
          >
            <SourceColumn
              rawJson={sourceJson}
              parsedData={sourceData}
              parseError={sourceError}
              summary={sourceSummary}
              viewMode={sourceViewMode}
              collapsed={sourceCollapsed}
              highlighted={activeColumnId === 'source'}
              onRawJsonChange={setSourceJson}
              onViewModeChange={setSourceViewMode}
              onToggleCollapse={() => setSourceCollapsed((c) => !c)}
              onExtractPath={(segments) => handleInsertExtractedStep(-1, sourceData, segments)}
              nextStepCode={steps[0]?.code ?? null}
              nextStepNumber={steps[0] ? 1 : undefined}
              onFullscreen={() => setFullscreenTarget({ kind: 'source' })}
              onLargeFileLoaded={handleLargeFileLoaded}
              columnRef={registerColumnRef('source')}
            />

            {steps.map((step, index) => {
              const upstreamName =
                index === 0 ? t.sourceData : steps[index - 1].name || `${t.untitledStep} ${index}`;
              const nextStep = steps[index + 1];
              return (
                <React.Fragment key={step.id}>
                  <div
                    aria-hidden="true"
                    className="flex w-3 shrink-0 items-center justify-center text-black/[0.18] dark:text-white/[0.22]"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </div>
                  <StepColumn
                    step={step}
                    index={index}
                    result={alignedResults[index]}
                    isExecuting={runningStepId === step.id}
                    highlighted={activeColumnId === step.id}
                    onUpdate={(patch) => handleUpdateStep(step.id, patch)}
                    onDelete={() => handleDeleteStep(step.id)}
                    onExtractPath={(segments) =>
                      handleInsertExtractedStep(index, alignedResults[index]?.output, segments)
                    }
                    upstreamName={upstreamName}
                    isFinalStep={index === steps.length - 1}
                    nextStepCode={nextStep?.code ?? null}
                    nextStepNumber={nextStep ? index + 2 : undefined}
                    onFullscreenJs={() => setFullscreenTarget({ kind: 'step-js', stepId: step.id })}
                    onFullscreenJson={() =>
                      setFullscreenTarget({ kind: 'step-json', stepId: step.id })
                    }
                    columnRef={registerColumnRef(step.id)}
                  />
                </React.Fragment>
              );
            })}
          </main>

          <AddStepColumn onAddPreset={handleAddPreset} />
        </div>

        <FullscreenFocusModal
          target={fullscreenTarget}
          onChangeTarget={setFullscreenTarget}
          sourceJson={sourceJson}
          sourceData={sourceData}
          sourceError={sourceError}
          sourceSummary={sourceSummary}
          sourceViewMode={sourceViewMode}
          onSourceJsonChange={setSourceJson}
          onSourceViewModeChange={setSourceViewMode}
          onExtractFromSource={(segments) => handleInsertExtractedStep(-1, sourceData, segments)}
          onLargeFileLoaded={handleLargeFileLoaded}
          steps={steps}
          results={alignedResults}
          runningStepId={runningStepId}
          onUpdateStep={handleUpdateStep}
          onExtractFromStep={handleInsertExtractedStep}
        />

        <ExportCodeModal
          open={exportModalOpen}
          code={exportedEs6Code}
          activeStepCount={steps.filter((s) => s.enabled).length}
          onClose={() => setExportModalOpen(false)}
        />

        {/* Frosted Status Toast (with Undo) */}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="fixed bottom-4 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-white/10 bg-[#111318]/94 px-3.5 py-1.5 text-xs font-medium text-white shadow-[0_12px_32px_-8px_rgba(17,19,24,0.35)] backdrop-blur-md dark:border-white/15 dark:bg-[#1B202C]/96 dark:text-[#ECEFF4] dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.7)]"
            >
              <span>{toast.message}</span>
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={() => toast.onUndo?.()}
                  className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/25 dark:bg-emerald-500/20 dark:text-emerald-200 dark:hover:bg-emerald-500/30"
                >
                  {t.undo}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
