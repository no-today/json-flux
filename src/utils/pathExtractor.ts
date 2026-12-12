import type { PathSegment } from '../types/pipeline';

const VALID_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function formatKeyAccess(key: string, optional = false): string {
  if (VALID_IDENTIFIER.test(key)) {
    return `${optional ? '?.' : '.'}${key}`;
  }
  const escaped = JSON.stringify(key);
  return `${optional ? '?.' : ''}[${escaped}]`;
}

export function formatJsAccessPath(segments: PathSegment[], rootName = 'data'): string {
  if (segments.length === 0) {
    return rootName;
  }
  let path = rootName;
  for (const seg of segments) {
    if (seg.type === 'index' && typeof seg.index === 'number') {
      path += `[${seg.index}]`;
    } else if (seg.type === 'key' && typeof seg.key === 'string') {
      path += formatKeyAccess(seg.key, false);
    }
  }
  return path;
}

function formatOptionalChain(segments: PathSegment[]): string {
  let chain = '';
  for (const seg of segments) {
    if (seg.type === 'index' && typeof seg.index === 'number') {
      chain += `?.[${seg.index}]`;
    } else if (seg.type === 'key' && typeof seg.key === 'string') {
      chain += formatKeyAccess(seg.key, true);
    }
  }
  return chain;
}

function resolveValueAtPath(root: unknown, segments: PathSegment[]): unknown {
  let current: unknown = root;
  for (const seg of segments) {
    if (current === null || current === undefined) {
      return undefined;
    }
    if (seg.type === 'index' && typeof seg.index === 'number') {
      current = Array.isArray(current) ? current[seg.index] : undefined;
    } else if (seg.type === 'key' && typeof seg.key === 'string') {
      current =
        typeof current === 'object' ? (current as Record<string, unknown>)[seg.key] : undefined;
    }
  }
  return current;
}

export function normalizeCode(code: string): string {
  return code.replace(/\s+/g, ' ').trim();
}

export function formatCanonicalExtractPath(segments: PathSegment[], rootName = 'data'): string {
  if (segments.length === 0) {
    return rootName;
  }

  const indexPositions: number[] = [];
  segments.forEach((seg, i) => {
    if (seg.type === 'index') {
      indexPositions.push(i);
    }
  });

  if (indexPositions.length === 0) {
    return formatJsAccessPath(segments, rootName);
  }

  const lastIdxPos = segments.length - 1;
  const endsWithIndex = segments[lastIdxPos].type === 'index';

  let path = rootName;
  segments.forEach((seg, i) => {
    if (seg.type === 'index' && typeof seg.index === 'number') {
      // Keep explicit index when it's the terminal target (e.g. data[1] or data[].orders[1])
      if (endsWithIndex && i === lastIdxPos) {
        path += `[${seg.index}]`;
      } else {
        path += '[]';
      }
    } else if (seg.type === 'key' && typeof seg.key === 'string') {
      path += formatKeyAccess(seg.key, false);
    }
  });
  return path;
}

function deriveStepName(segments: PathSegment[], locale: 'en' | 'zh' = 'en'): string {
  const prefix = locale === 'zh' ? '提取' : 'Extract';
  const keys = segments
    .filter((s): s is { type: 'key'; key: string } => s.type === 'key' && typeof s.key === 'string')
    .map((s) => s.key);

  if (keys.length === 0) {
    const lastIdx = segments[segments.length - 1];
    if (lastIdx && lastIdx.type === 'index' && typeof lastIdx.index === 'number') {
      return `${prefix} [${lastIdx.index}]`;
    }
    return locale === 'zh' ? '提取路径' : 'Extract Path';
  }

  const tail = keys.slice(-2).join('.');
  return `${prefix} ${tail}`;
}

export function generateExtractCodeForValue(
  targetValue: unknown,
  segments: PathSegment[],
  locale: 'en' | 'zh' = 'en'
): { stepName: string; code: string; canonicalPath: string } {
  const canonicalPath = formatCanonicalExtractPath(segments);

  if (segments.length === 0) {
    return {
      stepName: locale === 'zh' ? '复制数据' : 'Clone Data',
      code: 'return data;',
      canonicalPath,
    };
  }

  const stepName = deriveStepName(segments, locale);

  // Find positions of all array index segments
  const indexPositions: number[] = [];
  segments.forEach((seg, i) => {
    if (seg.type === 'index') {
      indexPositions.push(i);
    }
  });

  // Case 1: Pure object path (no array indices traversed)
  if (indexPositions.length === 0) {
    return {
      stepName,
      code: `return data${formatOptionalChain(segments)};`,
      canonicalPath,
    };
  }

  // Case 2: Target itself is a specific array element (e.g. data[1] or data.items[0])
  if (segments[segments.length - 1].type === 'index') {
    if (indexPositions.length === 1) {
      return {
        stepName,
        code: `return data${formatOptionalChain(segments)};`,
        canonicalPath,
      };
    }
    // Nested arrays ending in an index (e.g. data[0].orders[1]) -> grab that index from each parent item
    const beforeLastIdx = segments.slice(0, -1);
    const lastIndex = segments[segments.length - 1].index ?? 0;
    const base = generateArrayTraversalExpression(beforeLastIdx, false);
    return {
      stepName,
      code: `return ${base}\n  .map((item) => item?.[${lastIndex}]);`,
      canonicalPath,
    };
  }

  // Case 3: Path crosses one or more arrays and ends on a key (e.g. data[0].orders or data[0].profile.email)
  const targetIsArray = Array.isArray(targetValue);
  const expr = generateArrayTraversalExpression(segments, targetIsArray);
  return {
    stepName,
    code: `return ${expr};`,
    canonicalPath,
  };
}

export function generateExtractCode(
  rootData: unknown,
  segments: PathSegment[],
  locale: 'en' | 'zh' = 'en'
): { stepName: string; code: string; canonicalPath: string } {
  const targetValue = resolveValueAtPath(rootData, segments);
  return generateExtractCodeForValue(targetValue, segments, locale);
}

export function findExistingExtractedStep<T extends { id: string; name: string; code: string }>(
  steps: T[],
  insertAfterIndex: number,
  generatedCode: string
): { step: T; stepNumber: number } | null {
  const nextIndex = insertAfterIndex + 1;
  const nextStep = steps[nextIndex];
  if (!nextStep) return null;
  if (normalizeCode(nextStep.code) === normalizeCode(generatedCode)) {
    return { step: nextStep, stepNumber: nextIndex + 1 };
  }
  return null;
}

function generateArrayTraversalExpression(segments: PathSegment[], flattenFinal: boolean): string {
  const chunks: PathSegment[][] = [];
  let current: PathSegment[] = [];

  for (const seg of segments) {
    if (seg.type === 'index') {
      chunks.push(current);
      current = [];
    } else {
      current.push(seg);
    }
  }
  chunks.push(current);

  const prefix = chunks[0];
  const groups = chunks.slice(1);

  let expr =
    prefix.length > 0 ? `(data${formatOptionalChain(prefix)} ?? [])` : '(Array.isArray(data) ? data : [])';

  // Use clean `data` when root is directly iterated (no prefix)
  if (prefix.length === 0) {
    expr = 'data';
  }

  groups.forEach((group, idx) => {
    const isLast = idx === groups.length - 1;
    const chain = formatOptionalChain(group);

    if (group.length === 0) {
      if (!isLast || flattenFinal) {
        expr += `\n  .flatMap((item) => item ?? [])`;
      }
      return;
    }

    if (!isLast || flattenFinal) {
      expr += `\n  .flatMap((item) => item${chain} ?? [])`;
    } else {
      expr += `\n  .map((item) => item${chain})`;
    }
  });

  return expr;
}
