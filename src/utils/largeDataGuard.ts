export const MAX_STORAGE_SOURCE_BYTES = 1_500_000; // 1.5 MB
export const MAX_AUTO_FORMAT_IMPORT_BYTES = 1_500_000; // 1.5 MB
export const MAX_SYNTAX_HIGHLIGHT_CHARS = 180_000; // 180 KB
export const MAX_RAW_PREVIEW_CHARS = 500_000; // 500 KB
export const LARGE_PIPELINE_SOURCE_CHARS = 5_000_000; // 5 MB
export const LARGE_EXECUTION_TIMEOUT_MS = 4_000;

export const TREE_PAGE_SIZE = 100;
export const TABLE_PAGE_SIZE = 100;
export const TABLE_COLUMN_SAMPLE_SIZE = 500;
export const MAX_CELL_TOOLTIP_CHARS = 220;

export function getUtf8ByteLength(text: string): number {
  if (!text) return 0;
  // Fast conservative estimate for huge strings without allocating a full Uint8Array
  if (text.length > 500_000) {
    return text.length;
  }
  return new TextEncoder().encode(text).length;
}

export function shouldPersistSourceToStorage(sourceJson: string): boolean {
  return getUtf8ByteLength(sourceJson) <= MAX_STORAGE_SOURCE_BYTES;
}

export function shouldAutoFormatImport(fileSizeBytes: number): boolean {
  return fileSizeBytes <= MAX_AUTO_FORMAT_IMPORT_BYTES;
}

export function shouldEnableSyntaxHighlight(text: string): boolean {
  return text.length <= MAX_SYNTAX_HIGHLIGHT_CHARS;
}

export function getPipelineTimeoutMs(sourceJsonLength: number, defaultTimeoutMs: number): number {
  return sourceJsonLength >= LARGE_PIPELINE_SOURCE_CHARS
    ? Math.max(defaultTimeoutMs, LARGE_EXECUTION_TIMEOUT_MS)
    : defaultTimeoutMs;
}

export function getPagedSlice<T>(
  items: readonly T[],
  limit: number
): { visible: T[]; remaining: number; total: number } {
  const safeLimit = Math.max(1, limit);
  const total = items.length;
  if (total <= safeLimit) {
    return {
      visible: items as T[],
      remaining: 0,
      total,
    };
  }
  return {
    visible: items.slice(0, safeLimit),
    remaining: total - safeLimit,
    total,
  };
}

export function truncateRawPreview(
  rawText: string,
  maxChars: number = MAX_RAW_PREVIEW_CHARS
): { text: string; truncated: boolean; totalChars: number } {
  if (rawText.length <= maxChars) {
    return {
      text: rawText,
      truncated: false,
      totalChars: rawText.length,
    };
  }
  return {
    text: rawText.slice(0, maxChars),
    truncated: true,
    totalChars: rawText.length,
  };
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Safely produces a bounded cell tooltip string without calling JSON.stringify on massive subtrees.
 */
export function safePreviewTooltip(value: unknown, maxChars: number = MAX_CELL_TOOLTIP_CHARS): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') {
    return value.length > maxChars ? `${value.slice(0, maxChars)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    if (value.length > 25) {
      return `Array(${value.length})`;
    }
    try {
      const s = JSON.stringify(value);
      return s.length > maxChars ? `${s.slice(0, maxChars)}…` : s;
    } catch {
      return `Array(${value.length})`;
    }
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>);
    if (keys.length > 25) {
      return `Object(${keys.length} keys): ${keys.slice(0, 6).join(', ')}…`;
    }
    try {
      const s = JSON.stringify(value);
      return s.length > maxChars ? `${s.slice(0, maxChars)}…` : s;
    } catch {
      return `Object(${keys.length} keys)`;
    }
  }
  return String(value);
}
