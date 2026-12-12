export type FieldValueKind =
  | 'string'
  | 'number'
  | 'boolean'
  | 'array'
  | 'object'
  | 'null';

export interface FieldSuggestion {
  path: string;
  kind: FieldValueKind;
}

const VALID_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function classifyValue(value: unknown): FieldValueKind {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'string') return 'string';
  if (t === 'number') return 'number';
  if (t === 'boolean') return 'boolean';
  return 'object';
}

function joinFieldPath(prefix: string, key: string): string {
  if (!prefix) {
    return VALID_IDENTIFIER.test(key) ? key : `[${JSON.stringify(key)}]`;
  }
  return VALID_IDENTIFIER.test(key)
    ? `${prefix}.${key}`
    : `${prefix}[${JSON.stringify(key)}]`;
}

/**
 * Inspects upstream data (using first object item if array, or object itself)
 * and extracts up to `maxFields` (default 12) top-level and 2nd-level nested field paths.
 */
export function extractAvailableFields(
  data: unknown,
  maxFields = 12
): FieldSuggestion[] {
  if (data === null || data === undefined || typeof data !== 'object') {
    return [];
  }

  // Pick representative object sample
  let sample: Record<string, unknown> | null = null;
  if (Array.isArray(data)) {
    const firstObj = data.find((item) => isPlainObject(item));
    if (!firstObj) {
      return [];
    }
    sample = firstObj;
  } else if (isPlainObject(data)) {
    sample = data;
  }

  if (!sample) {
    return [];
  }

  const results: FieldSuggestion[] = [];
  const seen = new Set<string>();

  const pushField = (path: string, val: unknown) => {
    if (results.length >= maxFields || seen.has(path)) return;
    seen.add(path);
    results.push({ path, kind: classifyValue(val) });
  };

  // Pass 1: Top-level fields (always prioritized first)
  const nestedObjects: Array<{ prefix: string; obj: Record<string, unknown> }> = [];
  const nestedArraysOfObjects: Array<{ prefix: string; obj: Record<string, unknown> }> = [];

  for (const [key, val] of Object.entries(sample)) {
    const path = joinFieldPath('', key);
    pushField(path, val);
    if (isPlainObject(val)) {
      nestedObjects.push({ prefix: path, obj: val });
    } else if (Array.isArray(val)) {
      const firstChild = val.find((item) => isPlainObject(item));
      if (firstChild) {
        nestedArraysOfObjects.push({ prefix: path, obj: firstChild });
      }
    }
  }

  // Pass 2: Second-level nested object fields (e.g. profile.name, profile.email)
  for (const { prefix, obj } of nestedObjects) {
    if (results.length >= maxFields) break;
    for (const [subKey, subVal] of Object.entries(obj)) {
      pushField(joinFieldPath(prefix, subKey), subVal);
      if (results.length >= maxFields) break;
    }
  }

  // Pass 3: If still room, expose useful child keys from nested arrays (e.g. orders -> orderId, amount)
  for (const { obj } of nestedArraysOfObjects) {
    if (results.length >= maxFields) break;
    for (const [subKey, subVal] of Object.entries(obj)) {
      pushField(joinFieldPath('', subKey), subVal);
      if (results.length >= maxFields) break;
    }
  }

  return results;
}
