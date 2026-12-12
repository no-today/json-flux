export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'comment'
  | 'boolean'
  | 'key'
  | 'identifier'
  | 'operator';

export interface HighlightToken {
  kind: TokenKind;
  value: string;
}

const JS_KEYWORDS = new Set([
  'return',
  'const',
  'let',
  'var',
  'if',
  'else',
  'for',
  'of',
  'in',
  'while',
  'function',
  'new',
  'typeof',
  'switch',
  'case',
  'break',
  'continue',
  'try',
  'catch',
  'throw',
  'default',
  'export',
  'import',
  'from',
]);

const JS_LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);

export function tokenizeJs(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const regex =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b|=>|\?\?|\?\.|[{}()[\].,:;+-/*=<>!&|?]+)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', value: code.slice(lastIndex, match.index) });
    }
    const text = match[0];
    let kind: TokenKind = 'plain';

    if (text.startsWith('//') || text.startsWith('/*')) {
      kind = 'comment';
    } else if (text.startsWith("'") || text.startsWith('"') || text.startsWith('`')) {
      kind = 'string';
    } else if (/^\d/.test(text)) {
      kind = 'number';
    } else if (JS_KEYWORDS.has(text)) {
      kind = 'keyword';
    } else if (JS_LITERALS.has(text)) {
      kind = 'boolean';
    } else if (text === 'data') {
      kind = 'identifier';
    } else if (/^[A-Za-z_$]/.test(text)) {
      kind = 'plain';
    } else {
      kind = 'operator';
    }

    tokens.push({ kind, value: text });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < code.length) {
    tokens.push({ kind: 'plain', value: code.slice(lastIndex) });
  }

  return tokens;
}

export function tokenizeJson(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const regex =
    /("(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}[\],:])/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', value: code.slice(lastIndex, match.index) });
    }
    const text = match[0];
    if (text.startsWith('"') && text.endsWith(':')) {
      const colonIdx = text.lastIndexOf(':');
      tokens.push({ kind: 'key', value: text.slice(0, colonIdx) });
      tokens.push({ kind: 'operator', value: ':' });
    } else if (text.startsWith('"')) {
      tokens.push({ kind: 'string', value: text });
    } else if (/^-?\d/.test(text)) {
      tokens.push({ kind: 'number', value: text });
    } else if (text === 'true' || text === 'false' || text === 'null') {
      tokens.push({ kind: 'boolean', value: text });
    } else {
      tokens.push({ kind: 'operator', value: text });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < code.length) {
    tokens.push({ kind: 'plain', value: code.slice(lastIndex) });
  }

  return tokens;
}
