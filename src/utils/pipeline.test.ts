import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SOURCE_DATA, DEMO_SOURCE_JSON, createDemoSteps } from '../data/demoPipeline';
import {
  evaluatePipeline,
  executeStepCode,
  formatJsonString,
  minifyJsonString,
  summarizeData,
} from './pipelineEngine';
import {
  findExistingExtractedStep,
  formatJsAccessPath,
  generateExtractCode,
} from './pathExtractor';
import { convertToCsv, generateExportedEs6Code, getPresetTemplate } from './codeExporter';

test('demo pipeline evaluates all 2 default steps accurately', () => {
  const steps = createDemoSteps();
  const results = evaluatePipeline(DEMO_SOURCE_DATA, null, steps);

  assert.equal(results.length, 2);
  assert.equal(results[0].error, null);
  assert.equal(results[0].outputSummary.label, 'Array(6)');

  assert.equal(results[1].error, null);
  assert.equal(results[1].outputSummary.label, 'Array(3)');

  const finalOutput = results[1].output as Array<{
    customer: string;
    completedOrders: number;
    totalSpent: number;
  }>;
  assert.deepEqual(
    finalOutput.map((r) => [r.customer, r.completedOrders, r.totalSpent]),
    [
      ['Marcus Vance', 1, 799],
      ['Alice Chen', 2, 609.5],
      ['Elena Rostova', 1, 315],
    ]
  );
});

test('step errors are isolated without corrupting earlier steps', () => {
  const steps = createDemoSteps();
  steps[1].code = 'return data.nonExistentMethod();';
  const results = evaluatePipeline(DEMO_SOURCE_DATA, null, steps);

  assert.equal(results[0].error, null);
  assert.equal(results[0].outputSummary.label, 'Array(6)');

  assert.ok(results[1].error?.includes('TypeError'));
  assert.equal(results[1].upstreamError, false);
});

test('syntax error in step 1 blocks downstream cleanly without throwing', () => {
  const steps = createDemoSteps();
  steps[0].code = 'return data.map((x => ';
  const results = evaluatePipeline(DEMO_SOURCE_DATA, null, steps);

  assert.ok(results[0].error?.startsWith('SyntaxError:'));
  assert.equal(results[1].upstreamError, true);
  assert.ok(results[1].error?.includes('earlier step'));
});

test('disabling a step passes upstream data straight through', () => {
  const steps = createDemoSteps();
  steps[0].enabled = false;
  steps[1].code = 'return data.map((u) => u.id);';

  const results = evaluatePipeline(DEMO_SOURCE_DATA, null, steps);
  assert.equal(results[0].passedThrough, true);
  assert.equal(results[0].outputSummary.label, 'Array(3)');
  assert.deepEqual(results[1].output, ['usr_101', 'usr_102', 'usr_103']);
});

test('mutating input inside a step does not corrupt upstream data', () => {
  const source = [{ a: 1 }, { a: 2 }];
  const { output, error } = executeStepCode('data.reverse(); data[0].a = 999; return data;', source);
  assert.equal(error, null);
  assert.deepEqual(source, [{ a: 1 }, { a: 2 }]);
  assert.deepEqual(output, [{ a: 999 }, { a: 1 }]);
});

test('Click-to-Extract generates working flatMap/map code across nested JSON shapes', () => {
  // 1. Root array -> nested array field (orders)
  const extOrders = generateExtractCode(DEMO_SOURCE_DATA, [
    { type: 'index', index: 0 },
    { type: 'key', key: 'orders' },
  ]);
  assert.equal(extOrders.stepName, 'Extract orders');
  assert.ok(extOrders.code.includes('.flatMap('));
  const ordersRun = executeStepCode(extOrders.code, DEMO_SOURCE_DATA);
  assert.equal(ordersRun.error, null);
  assert.equal((ordersRun.output as unknown[]).length, 6);

  // 2. Root array -> nested primitive (profile.email)
  const extEmails = generateExtractCode(DEMO_SOURCE_DATA, [
    { type: 'index', index: 0 },
    { type: 'key', key: 'profile' },
    { type: 'key', key: 'email' },
  ]);
  assert.equal(extEmails.stepName, 'Extract profile.email');
  assert.ok(extEmails.code.includes('.map('));
  const emailsRun = executeStepCode(extEmails.code, DEMO_SOURCE_DATA);
  assert.deepEqual(emailsRun.output, [
    'alice.chen@northstar.io',
    'm.vance@studioframe.co',
    'elena@vervecloud.dev',
  ]);

  // 3. Doubly nested array -> leaf array (orders[0].items)
  const extItems = generateExtractCode(DEMO_SOURCE_DATA, [
    { type: 'index', index: 0 },
    { type: 'key', key: 'orders' },
    { type: 'index', index: 0 },
    { type: 'key', key: 'items' },
  ]);
  const itemsRun = executeStepCode(extItems.code, DEMO_SOURCE_DATA);
  assert.equal(itemsRun.error, null);
  assert.equal((itemsRun.output as unknown[]).length, 8);

  // 4. Pure object path with special key
  const objData = { 'api-meta': { totalCount: 42 } };
  const extMeta = generateExtractCode(objData, [
    { type: 'key', key: 'api-meta' },
    { type: 'key', key: 'totalCount' },
  ]);
  const metaRun = executeStepCode(extMeta.code, objData);
  assert.equal(metaRun.output, 42);
  assert.equal(
    formatJsAccessPath([
      { type: 'key', key: 'api-meta' },
      { type: 'key', key: 'totalCount' },
    ]),
    'data["api-meta"].totalCount'
  );

  // 5. Canonical paths, localized ZH titles, and duplicate-extraction detection across sibling array items
  assert.equal(extOrders.canonicalPath, 'data[].orders');
  assert.equal(extEmails.canonicalPath, 'data[].profile.email');
  assert.equal(extItems.canonicalPath, 'data[].orders[].items');
  assert.equal(extMeta.canonicalPath, 'data["api-meta"].totalCount');

  const extOrdersZh = generateExtractCode(
    DEMO_SOURCE_DATA,
    [
      { type: 'index', index: 1 },
      { type: 'key', key: 'orders' },
    ],
    'zh'
  );
  assert.equal(extOrdersZh.stepName, '提取 orders');
  assert.equal(extOrdersZh.code, extOrders.code);

  const existing = findExistingExtractedStep(
    [{ id: 's1', name: extOrders.stepName, code: extOrders.code }],
    -1,
    extOrdersZh.code
  );
  assert.ok(existing);
  assert.equal(existing?.step.id, 's1');
  assert.equal(existing?.stepNumber, 1);
});

test('Exported ES6 code executes cleanly and produces identical output to pipeline', () => {
  const steps = createDemoSteps();
  const pipelineResults = evaluatePipeline(DEMO_SOURCE_DATA, null, steps);
  const exported = generateExportedEs6Code(steps);

  assert.ok(exported.includes('export function transformData(input)'));
  const runnableBody = exported.replace('export function transformData', 'function transformData');
  const fn = new Function('input', `${runnableBody}\nreturn transformData(input);`);
  const exportedOutput = fn(DEMO_SOURCE_DATA);

  assert.deepEqual(exportedOutput, pipelineResults[1].output);
});

test('CSV export handles objects, commas, and quotes properly', () => {
  const rows = [
    { name: 'Alice, Jr.', note: 'Said "hello"', amount: 120 },
    { name: 'Bob', note: 'Clean', amount: 50 },
  ];
  const csv = convertToCsv(rows);
  assert.equal(csv, 'name,note,amount\n"Alice, Jr.","Said ""hello""",120\nBob,Clean,50');
});

test('JSON format, minify, summary, and preset templates work cleanly', () => {
  const minified = minifyJsonString(DEMO_SOURCE_JSON);
  assert.equal(minified.error, null);
  assert.ok(!minified.result.includes('\n'));

  const formatted = formatJsonString(minified.result);
  assert.equal(formatted.error, null);
  assert.equal(formatted.result, DEMO_SOURCE_JSON);

  assert.equal(summarizeData({ a: 1, b: 2 }).label, 'Object(2 keys)');
  assert.equal(summarizeData({ a: 1 }).label, 'Object(1 key)');
  assert.equal(summarizeData([1, 2, 3]).shortLabel, 'Arr:3');

  const filterPreset = getPresetTemplate('filter', [{ status: 'ok', amount: 10 }]);
  assert.ok(filterPreset.code.includes('status'));
});
