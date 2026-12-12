import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCALE,
  formatDataSummaryLabel,
  formatExportModalDesc,
  formatItemsCount,
  formatKeysCount,
  formatLoadedSharedToast,
  localizeSystemError,
  normalizeLocale,
  TRANSLATIONS,
} from './translations';

test('default locale is English and normalizeLocale falls back safely to en', () => {
  assert.equal(DEFAULT_LOCALE, 'en');
  assert.equal(normalizeLocale(undefined), 'en');
  assert.equal(normalizeLocale(null), 'en');
  assert.equal(normalizeLocale(''), 'en');
  assert.equal(normalizeLocale('fr'), 'en');
  assert.equal(normalizeLocale('en'), 'en');
  assert.equal(normalizeLocale('zh'), 'zh');
  assert.equal(normalizeLocale('zh-CN'), 'zh');
});

test('EN and ZH dictionaries have complete key parity and non-empty labels', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const zhKeys = Object.keys(TRANSLATIONS.zh).sort();
  assert.deepEqual(zhKeys, enKeys);

  for (const key of enKeys) {
    const enVal = TRANSLATIONS.en[key as keyof typeof TRANSLATIONS.en];
    const zhVal = TRANSLATIONS.zh[key as keyof typeof TRANSLATIONS.zh];
    if (typeof enVal === 'string') {
      assert.ok(enVal.trim().length > 0, `EN key "${key}" should be non-empty`);
      assert.ok(typeof zhVal === 'string' && zhVal.trim().length > 0, `ZH key "${key}" should be non-empty`);
    } else if (typeof enVal === 'object' && enVal !== null) {
      const subEn = Object.keys(enVal).sort();
      const subZh = Object.keys(zhVal as Record<string, unknown>).sort();
      assert.deepEqual(subZh, subEn);
    }
  }
});

test('localized formatters and system error translator work cleanly in EN and ZH', () => {
  assert.equal(formatItemsCount(1, 'en'), '1 item');
  assert.equal(formatItemsCount(3, 'en'), '3 items');
  assert.equal(formatItemsCount(3, 'zh'), '3 项');

  assert.equal(formatKeysCount(1, 'en'), '1 key');
  assert.equal(formatKeysCount(4, 'zh'), '4 键');

  assert.match(formatExportModalDesc(2, 'en'), /2 enabled steps/);
  assert.match(formatExportModalDesc(2, 'zh'), /合并 2 个步骤/);

  assert.match(formatLoadedSharedToast(1, 'en'), /1 step/);
  assert.match(formatLoadedSharedToast(2, 'zh'), /已加载 2 步/);

  assert.equal(
    formatDataSummaryLabel({ kind: 'array', count: 5, label: 'Array(5)', shortLabel: 'Arr:5' }, 'zh'),
    '表:5'
  );
  assert.equal(
    formatDataSummaryLabel({ kind: 'array', count: 5, label: 'Array(5)', shortLabel: 'Arr:5' }, 'en'),
    'Arr:5'
  );

  assert.match(
    localizeSystemError('Execution timed out (1500ms) - Possible infinite loop', 'zh') ?? '',
    /1500ms.*死循环/
  );
  assert.equal(
    localizeSystemError('SyntaxError: Unexpected token', 'zh'),
    'SyntaxError: Unexpected token'
  );
});
