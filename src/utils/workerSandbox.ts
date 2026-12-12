export interface WorkerExecResult {
  output: unknown;
  error: string | null;
  timedOut?: boolean;
}

export type StepExecutor = (
  code: string,
  inputData: unknown,
  timeoutMs?: number
) => Promise<WorkerExecResult>;

export const DEFAULT_EXECUTION_TIMEOUT_MS = 1500;
export const TIMEOUT_ERROR_MESSAGE =
  'Execution timed out (1500ms) - Possible infinite loop';

// Inline Blob Web Worker script: isolates execution off main thread and shadows network/worker globals
const WORKER_SOURCE = `
'use strict';

const SHADOW_NAMES = [
  'fetch',
  'XMLHttpRequest',
  'importScripts',
  'WebSocket',
  'EventSource',
  'indexedDB',
  'caches',
  'navigator',
  'self',
  'globalThis',
  'postMessage',
  'close',
  'Worker',
  'SharedWorker',
  'BroadcastChannel'
];

self.onmessage = function(event) {
  const payload = event.data;
  if (!payload || typeof payload.id !== 'number') return;

  const { id, code, data } = payload;

  if (!code || !code.trim()) {
    self.postMessage({ id, ok: true, output: data });
    return;
  }

  let fn;
  try {
    fn = new Function('data', ...SHADOW_NAMES, "'use strict';\\n" + code);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    self.postMessage({ id, ok: false, error: 'SyntaxError: ' + msg });
    return;
  }

  try {
    const shadowedUndefined = new Array(SHADOW_NAMES.length).fill(undefined);
    const result = fn(data, ...shadowedUndefined);

    if (typeof result === 'function' || typeof result === 'symbol') {
      self.postMessage({
        id,
        ok: false,
        error: 'TypeError: Step returned an unsupported type (' + typeof result + '). Return JSON-serializable data.'
      });
      return;
    }

    try {
      self.postMessage({ id, ok: true, output: result });
    } catch (cloneErr) {
      // Fallback for objects containing non-cloneable properties (e.g. functions/proxies)
      try {
        const sanitized = JSON.parse(JSON.stringify(result));
        self.postMessage({ id, ok: true, output: sanitized });
      } catch (jsonErr) {
        const msg = cloneErr && cloneErr.message ? cloneErr.message : String(cloneErr);
        self.postMessage({ id, ok: false, error: 'DataCloneError: ' + msg });
      }
    }
  } catch (err) {
    if (err && err.name && err.message) {
      self.postMessage({ id, ok: false, error: err.name + ': ' + err.message });
    } else {
      self.postMessage({ id, ok: false, error: String(err) });
    }
  }
};
`;

interface PendingTask {
  id: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (res: WorkerExecResult) => void;
}

export class WorkerSandboxEngine {
  private worker: Worker | null = null;
  private blobUrl: string | null = null;
  private nextId = 1;
  private activeTask: PendingTask | null = null;

  private ensureWorker(): Worker {
    if (this.worker) {
      return this.worker;
    }

    if (!this.blobUrl) {
      const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
      this.blobUrl = URL.createObjectURL(blob);
    }

    const worker = new Worker(this.blobUrl);
    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as {
        id?: number;
        ok?: boolean;
        output?: unknown;
        error?: string;
      };
      if (!this.activeTask || msg?.id !== this.activeTask.id) {
        return;
      }
      const task = this.activeTask;
      this.activeTask = null;
      clearTimeout(task.timer);

      if (msg.ok) {
        task.resolve({ output: msg.output, error: null });
      } else {
        task.resolve({ output: undefined, error: msg.error ?? 'Unknown execution error' });
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      if (!this.activeTask) return;
      const task = this.activeTask;
      this.activeTask = null;
      clearTimeout(task.timer);
      this.terminateWorker();
      task.resolve({
        output: undefined,
        error: event.message || 'Worker execution error',
      });
    };

    this.worker = worker;
    return worker;
  }

  private terminateWorker() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  /**
   * Aborts any currently running task (e.g. if a newer edit supersedes an in-flight run)
   * and terminates the worker so an infinite loop cannot block the next edit.
   */
  public abortCurrent() {
    if (this.activeTask) {
      const task = this.activeTask;
      this.activeTask = null;
      clearTimeout(task.timer);
      this.terminateWorker();
      task.resolve({ output: undefined, error: null });
    }
  }

  public execute(
    code: string,
    inputData: unknown,
    timeoutMs: number = DEFAULT_EXECUTION_TIMEOUT_MS
  ): Promise<WorkerExecResult> {
    // Abort any stale active run before posting the next task
    if (this.activeTask) {
      this.abortCurrent();
    }

    return new Promise<WorkerExecResult>((resolve) => {
      let worker: Worker;
      try {
        worker = this.ensureWorker();
      } catch (err) {
        resolve({
          output: undefined,
          error: `WorkerError: ${err instanceof Error ? err.message : String(err)}`,
        });
        return;
      }

      const id = this.nextId++;
      const timer = setTimeout(() => {
        if (!this.activeTask || this.activeTask.id !== id) return;
        this.activeTask = null;
        // Hard kill stuck Worker and let next run rebuild a clean instance
        this.terminateWorker();
        resolve({
          output: undefined,
          error:
            timeoutMs === DEFAULT_EXECUTION_TIMEOUT_MS
              ? TIMEOUT_ERROR_MESSAGE
              : `Execution timed out (${timeoutMs}ms) - Possible infinite loop`,
          timedOut: true,
        });
      }, timeoutMs);

      this.activeTask = { id, timer, resolve };

      try {
        worker.postMessage({ id, code, data: inputData });
      } catch (err) {
        clearTimeout(timer);
        this.activeTask = null;
        // Fallback serialization if inputData has non-cloneable shape
        try {
          const safeData = JSON.parse(JSON.stringify(inputData));
          const retryTimer = setTimeout(() => {
            if (!this.activeTask || this.activeTask.id !== id) return;
            this.activeTask = null;
            this.terminateWorker();
            resolve({
              output: undefined,
              error: TIMEOUT_ERROR_MESSAGE,
              timedOut: true,
            });
          }, timeoutMs);
          this.activeTask = { id, timer: retryTimer, resolve };
          worker.postMessage({ id, code, data: safeData });
        } catch {
          resolve({
            output: undefined,
            error: `DataCloneError: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }
    });
  }

  public dispose() {
    this.abortCurrent();
    this.terminateWorker();
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
  }
}
