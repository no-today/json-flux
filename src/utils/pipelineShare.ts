import type { TransformStep, ViewMode } from '../types/pipeline';

export const HASH_PREFIX = '#pipe=';
const MAX_SHARED_STEPS = 50;

interface CompactSharedStep {
  n: string;
  e: 0 | 1;
  c: string;
  m?: ViewMode;
}

interface SharedPipelinePayload {
  v: 1;
  steps: CompactSharedStep[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressDeflateRaw(input: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(input)).then(() => writer.close());
  const chunks: Uint8Array[] = [];
  const reader = stream.readable.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  await writePromise;
  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

async function decompressDeflateRaw(input: Uint8Array): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(input)).then(() => writer.close());
  const chunks: Uint8Array[] = [];
  const reader = stream.readable.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  await writePromise;
  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function isValidViewMode(value: unknown): value is ViewMode {
  return value === 'tree' || value === 'table' || value === 'raw';
}

/**
 * Compresses and encodes ONLY step definitions (name, enabled, code, viewMode)
 * into a URL-safe hash string (`#pipe=...`). Never includes source JSON data.
 */
export async function encodePipelineToHash(steps: TransformStep[]): Promise<string> {
  const payload: SharedPipelinePayload = {
    v: 1,
    steps: steps.slice(0, MAX_SHARED_STEPS).map((step) => ({
      n: step.name,
      e: step.enabled ? 1 : 0,
      c: step.code,
      m: step.viewMode,
    })),
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));

  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressed = await compressDeflateRaw(jsonBytes);
      return `${HASH_PREFIX}v1.${bytesToBase64Url(compressed)}`;
    } catch {
      // Fall through to uncompressed base64url
    }
  }

  return `${HASH_PREFIX}v0.${bytesToBase64Url(jsonBytes)}`;
}

/**
 * Decodes and strictly validates a `#pipe=...` URL hash back into TransformStep[].
 * Returns null if the hash is missing, corrupted, or fails schema validation.
 */
export async function decodePipelineFromHash(hash: string): Promise<TransformStep[] | null> {
  if (!hash || !hash.startsWith(HASH_PREFIX)) {
    return null;
  }

  const encoded = hash.slice(HASH_PREFIX.length).trim();
  if (!encoded) {
    return null;
  }

  try {
    let jsonBytes: Uint8Array;

    if (encoded.startsWith('v1.')) {
      if (typeof DecompressionStream === 'undefined') {
        return null;
      }
      const compressed = base64UrlToBytes(encoded.slice(3));
      jsonBytes = await decompressDeflateRaw(compressed);
    } else if (encoded.startsWith('v0.')) {
      jsonBytes = base64UrlToBytes(encoded.slice(3));
    } else {
      return null;
    }

    const text = new TextDecoder().decode(jsonBytes);
    const parsed = JSON.parse(text) as Partial<SharedPipelinePayload>;

    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.steps)) {
      return null;
    }

    const hydrated: TransformStep[] = [];
    const safeSteps = parsed.steps.slice(0, MAX_SHARED_STEPS);

    for (let i = 0; i < safeSteps.length; i++) {
      const raw = safeSteps[i];
      if (!raw || typeof raw !== 'object') {
        return null;
      }
      if (typeof raw.n !== 'string' || typeof raw.c !== 'string') {
        return null;
      }
      hydrated.push({
        id: `shared-step-${i + 1}-${Date.now().toString(36)}`,
        name: raw.n.slice(0, 120),
        enabled: raw.e !== 0,
        code: raw.c,
        collapsed: false,
        viewMode: isValidViewMode(raw.m) ? raw.m : 'tree',
        splitRatio: 0.42,
      });
    }

    return hydrated;
  } catch {
    return null;
  }
}
