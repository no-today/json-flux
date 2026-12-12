import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatByteSize,
  getPagedSlice,
  getPipelineTimeoutMs,
  LARGE_EXECUTION_TIMEOUT_MS,
  LARGE_PIPELINE_SOURCE_CHARS,
  MAX_AUTO_FORMAT_IMPORT_BYTES,
  MAX_RAW_PREVIEW_CHARS,
  MAX_STORAGE_SOURCE_BYTES,
  MAX_SYNTAX_HIGHLIGHT_CHARS,
  safePreviewTooltip,
  shouldAutoFormatImport,
  shouldEnableSyntaxHighlight,
  shouldPersistSourceToStorage,
  truncateRawPreview,
} from './largeDataGuard';

test('large source JSON skips localStorage persistence and auto-format above threshold', () => {
  assert.equal(shouldPersistSourceToStorage('{"ok":true}'), true);
  assert.equal(shouldPersistSourceToStorage('a'.repeat(MAX_STORAGE_SOURCE_BYTES + 10)), false);

  assert.equal(shouldAutoFormatImport(500_000), true);
  assert.equal(shouldAutoFormatImport(MAX_AUTO_FORMAT_IMPORT_BYTES + 1), false);
});

test('syntax highlighting disables cleanly above threshold to avoid regex freeze', () => {
  assert.equal(shouldEnableSyntaxHighlight('const x = 1;'), true);
  assert.equal(shouldEnableSyntaxHighlight('x'.repeat(MAX_SYNTAX_HIGHLIGHT_CHARS + 1)), false);
});

test('getPagedSlice returns bounded slice and exact remaining count', () => {
  const items = Array.from({ length: 2500 }, (_, i) => i);
  const first = getPagedSlice(items, 100);
  assert.equal(first.visible.length, 100);
  assert.equal(first.remaining, 2400);
  assert.equal(first.total, 2500);

  const all = getPagedSlice(items, 3000);
  assert.equal(all.visible.length, 2500);
  assert.equal(all.remaining, 0);
});

test('truncateRawPreview caps huge raw text while reporting total length', () => {
  const small = truncateRawPreview('{"a":1}');
  assert.equal(small.truncated, false);
  assert.equal(small.text, '{"a":1}');

  const huge = 'x'.repeat(MAX_RAW_PREVIEW_CHARS + 5000);
  const res = truncateRawPreview(huge);
  assert.equal(res.truncated, true);
  assert.equal(res.text.length, MAX_RAW_PREVIEW_CHARS);
  assert.equal(res.totalChars, huge.length);
});

test('pipeline timeout stays 1500ms for normal payloads and scales up for huge inputs', () => {
  assert.equal(getPipelineTimeoutMs(10_000, 1500), 1500);
  assert.equal(
    getPipelineTimeoutMs(LARGE_PIPELINE_SOURCE_CHARS + 1, 1500),
    LARGE_EXECUTION_TIMEOUT_MS
  );
});

test('safePreviewTooltip avoids stringifying huge arrays and formats byte sizes cleanly', () => {
  const bigArr = Array.from({ length: 10000 }, (_, i) => ({ id: i }));
  assert.equal(safePreviewTooltip(bigArr), 'Array(10000)');
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(5 * 1024 * 1024), '5.0 MB');
});
