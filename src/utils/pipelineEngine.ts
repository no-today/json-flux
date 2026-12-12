import type { DataSummary, StepExecutionResult, TransformStep } from '../types/pipeline';

export function cloneSafe<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  try {
    return structuredClone(value);
  } catch {
    try {
      return JSON.parse(JSON.stringify(value)) as T;
    } catch {
      return value;
    }
  }
}

export function summarizeData(value: unknown, hasError = false): DataSummary {
  if (hasError) {
    return {
      kind: 'error',
      label: 'Error',
      shortLabel: 'Err',
    };
  }
  if (value === null) {
    return {
      kind: 'null',
      label: 'Null',
      shortLabel: 'Null',
    };
  }
  if (value === undefined) {
    return {
      kind: 'undefined',
      label: 'Undefined',
      shortLabel: 'Undef',
    };
  }
  if (Array.isArray(value)) {
    return {
      kind: 'array',
      count: value.length,
      label: `Array(${value.length})`,
      shortLabel: `Arr:${value.length}`,
    };
  }
  const type = typeof value;
  if (type === 'object') {
    const keyCount = Object.keys(value as Record<string, unknown>).length;
    return {
      kind: 'object',
      count: keyCount,
      label: `Object(${keyCount} ${keyCount === 1 ? 'key' : 'keys'})`,
      shortLabel: `Obj:${keyCount}`,
    };
  }
  if (type === 'string') {
    const len = (value as string).length;
    return {
      kind: 'string',
      count: len,
      label: `String(${len})`,
      shortLabel: `Str:${len}`,
    };
  }
  if (type === 'number') {
    return {
      kind: 'number',
      label: 'Number',
      shortLabel: 'Num',
    };
  }
  if (type === 'boolean') {
    return {
      kind: 'boolean',
      label: 'Boolean',
      shortLabel: 'Bool',
    };
  }
  return {
    kind: 'undefined',
    label: String(type),
    shortLabel: String(type),
  };
}

export function parseJsonSource(raw: string): { data: unknown; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { data: null, error: 'Source JSON is empty. Paste valid JSON or import a .json file.' };
  }
  try {
    const parsed = JSON.parse(raw);
    return { data: parsed, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { data: null, error: message };
  }
}

export function formatJsonString(raw: string): { result: string; error: string | null } {
  const { data, error } = parseJsonSource(raw);
  if (error) {
    return { result: raw, error };
  }
  return { result: JSON.stringify(data, null, 2), error: null };
}

export function minifyJsonString(raw: string): { result: string; error: string | null } {
  const { data, error } = parseJsonSource(raw);
  if (error) {
    return { result: raw, error };
  }
  return { result: JSON.stringify(data), error: null };
}

export function executeStepCode(
  code: string,
  inputData: unknown
): { output: unknown; error: string | null } {
  const trimmed = code.trim();
  if (!trimmed) {
    return { output: inputData, error: null };
  }

  let fn: (data: unknown) => unknown;
  try {
    // Compile user ES6 body receiving `data` in strict mode
    fn = new Function('data', `'use strict';\n${code}`) as (data: unknown) => unknown;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: undefined, error: `SyntaxError: ${message}` };
  }

  try {
    const safeInput = cloneSafe(inputData);
    const result = fn(safeInput);
    if (typeof result === 'function' || typeof result === 'symbol') {
      return {
        output: undefined,
        error: `TypeError: Step returned an unsupported type (${typeof result}). Return JSON-serializable data.`,
      };
    }
    return { output: result, error: null };
  } catch (err) {
    if (err instanceof Error) {
      return { output: undefined, error: `${err.name}: ${err.message}` };
    }
    return { output: undefined, error: String(err) };
  }
}

export function evaluatePipeline(
  sourceData: unknown,
  sourceError: string | null,
  steps: TransformStep[]
): StepExecutionResult[] {
  const results: StepExecutionResult[] = [];
  let currentData: unknown = sourceData;
  let hasUpstreamError = Boolean(sourceError);

  for (const step of steps) {
    const inputSummary = summarizeData(currentData, hasUpstreamError);

    if (hasUpstreamError) {
      results.push({
        stepId: step.id,
        input: undefined,
        output: undefined,
        error: 'Blocked by an error in an earlier step.',
        upstreamError: true,
        passedThrough: false,
        inputSummary,
        outputSummary: summarizeData(undefined, true),
      });
      continue;
    }

    if (!step.enabled) {
      results.push({
        stepId: step.id,
        input: currentData,
        output: currentData,
        error: null,
        upstreamError: false,
        passedThrough: true,
        inputSummary,
        outputSummary: summarizeData(currentData),
      });
      continue;
    }

    const { output, error } = executeStepCode(step.code, currentData);
    if (error) {
      hasUpstreamError = true;
      results.push({
        stepId: step.id,
        input: currentData,
        output: undefined,
        error,
        upstreamError: false,
        passedThrough: false,
        inputSummary,
        outputSummary: summarizeData(undefined, true),
      });
    } else {
      currentData = output;
      results.push({
        stepId: step.id,
        input: results.length > 0 ? results[results.length - 1].output : sourceData,
        output,
        error: null,
        upstreamError: false,
        passedThrough: false,
        inputSummary,
        outputSummary: summarizeData(output),
      });
    }
  }

  return results;
}

export function safeJsonStringify(value: unknown, space = 2): string {
  if (value === undefined) {
    return 'undefined';
  }
  try {
    return JSON.stringify(value, null, space);
  } catch (err) {
    return `// Could not serialize value: ${err instanceof Error ? err.message : String(err)}`;
  }
}
