import type { StepExecutionResult, TransformStep } from '../types/pipeline';
import { summarizeData } from './pipelineEngine';
import type { StepExecutor } from './workerSandbox';

export interface CachedStepEntry {
  code: string;
  enabled: boolean;
  inputRef: unknown;
  result: StepExecutionResult;
}

export type StepCacheMap = Map<string, CachedStepEntry>;

export interface PipelineEvaluationOutcome {
  results: StepExecutionResult[];
  executedStepIds: string[];
  cachedStepIds: string[];
  cancelled: boolean;
}

export async function evaluatePipelineWithCache(options: {
  sourceData: unknown;
  sourceError: string | null;
  steps: TransformStep[];
  cache: StepCacheMap;
  executor: StepExecutor;
  timeoutMs?: number;
  isCancelled?: () => boolean;
  onStepStart?: (stepId: string) => void;
  onStepComplete?: (stepId: string, partialResults: StepExecutionResult[]) => void;
}): Promise<PipelineEvaluationOutcome> {
  const {
    sourceData,
    sourceError,
    steps,
    cache,
    executor,
    timeoutMs,
    isCancelled = () => false,
    onStepStart,
    onStepComplete,
  } = options;

  // Prune deleted steps from cache
  const activeStepIds = new Set(steps.map((s) => s.id));
  for (const cachedId of cache.keys()) {
    if (!activeStepIds.has(cachedId)) {
      cache.delete(cachedId);
    }
  }

  const results: StepExecutionResult[] = [];
  const executedStepIds: string[] = [];
  const cachedStepIds: string[] = [];

  let currentData: unknown = sourceData;
  let hasUpstreamError = Boolean(sourceError);

  for (const step of steps) {
    if (isCancelled()) {
      return { results, executedStepIds, cachedStepIds, cancelled: true };
    }

    const inputSummary = summarizeData(currentData, hasUpstreamError);

    if (hasUpstreamError) {
      const blockedResult: StepExecutionResult = {
        stepId: step.id,
        input: undefined,
        output: undefined,
        error: 'Blocked by an error in an earlier step.',
        upstreamError: true,
        passedThrough: false,
        inputSummary,
        outputSummary: summarizeData(undefined, true),
      };
      results.push(blockedResult);
      // Do not keep stale successful cache for blocked steps
      cache.delete(step.id);
      continue;
    }

    if (!step.enabled) {
      const passThroughResult: StepExecutionResult = {
        stepId: step.id,
        input: currentData,
        output: currentData,
        error: null,
        upstreamError: false,
        passedThrough: true,
        inputSummary,
        outputSummary: summarizeData(currentData),
      };
      results.push(passThroughResult);
      cachedStepIds.push(step.id);
      cache.set(step.id, {
        code: step.code,
        enabled: false,
        inputRef: currentData,
        result: passThroughResult,
      });
      continue;
    }

    // Check per-step cache hit: same upstream input reference + same code + enabled
    const cached = cache.get(step.id);
    if (
      cached &&
      cached.enabled === true &&
      cached.code === step.code &&
      Object.is(cached.inputRef, currentData)
    ) {
      results.push(cached.result);
      cachedStepIds.push(step.id);
      if (cached.result.error) {
        hasUpstreamError = true;
      } else {
        currentData = cached.result.output;
      }
      continue;
    }

    // Cache miss -> execute step inside sandboxed Web Worker
    onStepStart?.(step.id);
    const execRes = await executor(step.code, currentData, timeoutMs);

    if (isCancelled()) {
      return { results, executedStepIds, cachedStepIds, cancelled: true };
    }

    executedStepIds.push(step.id);

    if (execRes.error) {
      hasUpstreamError = true;
      const errResult: StepExecutionResult = {
        stepId: step.id,
        input: currentData,
        output: undefined,
        error: execRes.error,
        upstreamError: false,
        passedThrough: false,
        inputSummary,
        outputSummary: summarizeData(undefined, true),
      };
      results.push(errResult);
      cache.set(step.id, {
        code: step.code,
        enabled: true,
        inputRef: currentData,
        result: errResult,
      });
      onStepComplete?.(step.id, [...results]);
    } else {
      const okResult: StepExecutionResult = {
        stepId: step.id,
        input: currentData,
        output: execRes.output,
        error: null,
        upstreamError: false,
        passedThrough: false,
        inputSummary,
        outputSummary: summarizeData(execRes.output),
      };
      results.push(okResult);
      cache.set(step.id, {
        code: step.code,
        enabled: true,
        inputRef: currentData,
        result: okResult,
      });
      currentData = execRes.output;
      onStepComplete?.(step.id, [...results]);
    }
  }

  return { results, executedStepIds, cachedStepIds, cancelled: false };
}
