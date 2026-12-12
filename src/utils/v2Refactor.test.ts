import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoSteps, DEMO_SOURCE_DATA } from '../data/demoPipeline';
import { executeStepCode } from './pipelineEngine';
import { evaluatePipelineWithCache, type StepCacheMap } from './pipelineCache';
import { extractAvailableFields } from './fieldExtractor';
import { decodePipelineFromHash, encodePipelineToHash, HASH_PREFIX } from './pipelineShare';
import { TIMEOUT_ERROR_MESSAGE, type StepExecutor } from './workerSandbox';

test('per-step cache reuses step 1 output when only step 2 code changes', async () => {
  const cache: StepCacheMap = new Map();
  const steps = createDemoSteps();
  const calls: string[] = [];

  const mockExecutor: StepExecutor = async (code, data) => {
    calls.push(code.slice(0, 20));
    return executeStepCode(code, data);
  };

  // Run 1: both steps execute
  const run1 = await evaluatePipelineWithCache({
    sourceData: DEMO_SOURCE_DATA,
    sourceError: null,
    steps,
    cache,
    executor: mockExecutor,
  });

  assert.deepEqual(run1.executedStepIds, [steps[0].id, steps[1].id]);
  assert.equal(run1.results[0].outputSummary.label, 'Array(6)');
  assert.equal(run1.results[1].outputSummary.label, 'Array(3)');

  // Run 2: edit ONLY step 2 -> step 1 MUST hit cache and not re-run!
  const updatedSteps = [
    steps[0],
    {
      ...steps[1],
      code: 'return data.filter((o) => o.status === "pending");',
    },
  ];

  const run2 = await evaluatePipelineWithCache({
    sourceData: DEMO_SOURCE_DATA,
    sourceError: null,
    steps: updatedSteps,
    cache,
    executor: mockExecutor,
  });

  assert.deepEqual(run2.cachedStepIds, [steps[0].id]);
  assert.deepEqual(run2.executedStepIds, [steps[1].id]);
  assert.equal(run2.results[0].output, run1.results[0].output); // exact cached reference
  assert.equal(run2.results[1].outputSummary.label, 'Array(1)');
  assert.equal(calls.length, 3); // 2 from run1 + 1 from run2
});

test('timeout error in step 2 isolates failure and recovers after fix', async () => {
  const cache: StepCacheMap = new Map();
  const steps = createDemoSteps();

  const timeoutAwareExecutor: StepExecutor = async (code, data) => {
    if (code.includes('while (true)')) {
      return { output: undefined, error: TIMEOUT_ERROR_MESSAGE, timedOut: true };
    }
    return executeStepCode(code, data);
  };

  // Step 2 has an infinite loop
  const brokenSteps = [steps[0], { ...steps[1], code: 'while (true) {}' }];
  const runBroken = await evaluatePipelineWithCache({
    sourceData: DEMO_SOURCE_DATA,
    sourceError: null,
    steps: brokenSteps,
    cache,
    executor: timeoutAwareExecutor,
  });

  assert.equal(runBroken.results[0].error, null);
  assert.equal(runBroken.results[0].outputSummary.label, 'Array(6)');
  assert.equal(runBroken.results[1].error, TIMEOUT_ERROR_MESSAGE);

  // Fix step 2 -> step 1 is cached, step 2 recovers cleanly
  const runFixed = await evaluatePipelineWithCache({
    sourceData: DEMO_SOURCE_DATA,
    sourceError: null,
    steps,
    cache,
    executor: timeoutAwareExecutor,
  });

  assert.deepEqual(runFixed.cachedStepIds, [steps[0].id]);
  assert.deepEqual(runFixed.executedStepIds, [steps[1].id]);
  assert.equal(runFixed.results[1].error, null);
  assert.equal(runFixed.results[1].outputSummary.label, 'Array(3)');
});

test('extractAvailableFields extracts up to 12 real fields including nested paths', () => {
  const sourceFields = extractAvailableFields(DEMO_SOURCE_DATA, 12);
  const paths = sourceFields.map((f) => f.path);

  assert.ok(paths.length <= 12);
  assert.ok(paths.includes('id'));
  assert.ok(paths.includes('tier'));
  assert.ok(paths.includes('profile'));
  assert.ok(paths.includes('orders'));
  assert.ok(paths.includes('profile.name'));
  assert.ok(paths.includes('profile.email'));

  // Handles special characters and non-object inputs cleanly
  assert.deepEqual(extractAvailableFields('just a string'), []);
  assert.deepEqual(extractAvailableFields([1, 2, 3]), []);
  assert.deepEqual(extractAvailableFields(null), []);

  const specialFields = extractAvailableFields({ 'first-name': 'Ada', meta: { 'zip-code': 94107 } });
  assert.deepEqual(
    specialFields.map((f) => f.path),
    ['["first-name"]', 'meta', 'meta["zip-code"]']
  );
});

test('URL hash pipeline sharing round-trips steps without leaking source data', async () => {
  const steps = createDemoSteps();
  steps[0].enabled = false;
  steps[1].name = 'Revenue · Top Buyers';

  const hash = await encodePipelineToHash(steps);
  assert.ok(hash.startsWith(HASH_PREFIX));
  assert.ok(!hash.includes('alice.chen@northstar.io'));

  const decoded = await decodePipelineFromHash(hash);
  assert.ok(decoded !== null);
  assert.equal(decoded.length, 2);
  assert.equal(decoded[0].name, steps[0].name);
  assert.equal(decoded[0].enabled, false);
  assert.equal(decoded[0].code, steps[0].code);
  assert.equal(decoded[1].name, 'Revenue · Top Buyers');
  assert.equal(decoded[1].enabled, true);
  assert.equal(decoded[1].viewMode, 'table');

  // Corrupt or invalid hashes fail safely
  assert.equal(await decodePipelineFromHash(''), null);
  assert.equal(await decodePipelineFromHash('#pipe=v1.not-valid-base64!!!'), null);
  assert.equal(await decodePipelineFromHash('#other=123'), null);
});
