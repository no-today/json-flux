import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { shouldEnableSyntaxHighlight } from '../utils/largeDataGuard';
import { tokenizeJs, tokenizeJson, type TokenKind } from '../utils/syntaxHighlight';

export interface CodeEditorHandle {
  insertAtCursor: (text: string) => void;
  focus: () => void;
}

interface CodeEditorProps {
  value: string;
  onChange?: (next: string) => void;
  language: 'js' | 'json';
  readOnly?: boolean;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-[#1F2430] dark:text-[#E2E8F0]',
  keyword: 'text-[#7C3AED] dark:text-[#C084FC] font-medium',
  string: 'text-[#059669] dark:text-[#34D399]',
  number: 'text-[#D97706] dark:text-[#FBBF24]',
  comment: 'text-[#94A3B8] dark:text-[#64748B] italic',
  boolean: 'text-[#9333EA] dark:text-[#C084FC]',
  key: 'text-[#1E293B] dark:text-[#E2E8F0] font-medium',
  identifier: 'text-[#2563EB] dark:text-[#60A5FA] font-medium',
  operator: 'text-[#64748B] dark:text-[#94A3B8]',
};

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { value, onChange, language, readOnly = false, ariaLabel, placeholder, className = '' },
  ref
) {
  const { t } = useI18n();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const lastSelectionRef = useRef<{ start: number; end: number } | null>(null);

  const highlightEnabled = shouldEnableSyntaxHighlight(value);

  const lines = useMemo(() => {
    if (!highlightEnabled) return [];
    const count = value ? value.split('\n').length : 1;
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [value, highlightEnabled]);

  const tokens = useMemo(() => {
    if (!highlightEnabled) return [];
    return language === 'js' ? tokenizeJs(value) : tokenizeJson(value);
  }, [value, language, highlightEnabled]);

  const captureSelection = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    lastSelectionRef.current = {
      start: ta.selectionStart ?? value.length,
      end: ta.selectionEnd ?? value.length,
    };
  };

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        textareaRef.current?.focus();
      },
      insertAtCursor: (text: string) => {
        if (readOnly || !onChange) return;
        const ta = textareaRef.current;
        const isFocused = ta !== null && document.activeElement === ta;
        const start = isFocused
          ? ta.selectionStart
          : (lastSelectionRef.current?.start ?? value.length);
        const end = isFocused
          ? ta.selectionEnd
          : (lastSelectionRef.current?.end ?? value.length);

        const safeStart = Math.max(0, Math.min(start, value.length));
        const safeEnd = Math.max(safeStart, Math.min(end, value.length));

        const next = `${value.slice(0, safeStart)}${text}${value.slice(safeEnd)}`;
        const nextCursor = safeStart + text.length;
        lastSelectionRef.current = { start: nextCursor, end: nextCursor };
        onChange(next);

        requestAnimationFrame(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.selectionStart = nextCursor;
            textareaRef.current.selectionEnd = nextCursor;
          }
        });
      },
    }),
    [onChange, readOnly, value]
  );

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly || !onChange) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      lastSelectionRef.current = { start: start + 2, end: start + 2 };
      onChange(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  // High-speed plain textarea fallback for massive text (>180KB) to guarantee zero regex/DOM freeze
  if (!highlightEnabled) {
    return (
      <div
        title={t.plainModeTitle}
        className={`relative flex h-full w-full overflow-hidden bg-[#FAFAFB] font-mono text-[12px] leading-[19px] dark:bg-[#0E1117] ${className}`}
      >
        <textarea
          ref={textareaRef}
          aria-label={ariaLabel}
          value={value}
          readOnly={readOnly}
          placeholder={placeholder}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          onSelect={captureSelection}
          onKeyUp={captureSelection}
          onClick={captureSelection}
          onBlur={captureSelection}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            lastSelectionRef.current = {
              start: e.target.selectionStart,
              end: e.target.selectionEnd,
            };
            onChange?.(e.target.value);
          }}
          className="h-full w-full resize-none overflow-auto whitespace-pre bg-transparent px-3 py-2 font-mono text-[12px] leading-[19px] text-[#1F2430] caret-[#111318] outline-none placeholder:text-[#A1A1AA] selection:bg-[#2563EB]/15 dark:text-[#E2E8F0] dark:caret-[#ECEFF4] dark:placeholder:text-[#525A6B] dark:selection:bg-emerald-400/20 [font-variant-ligatures:none]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full overflow-hidden bg-[#FAFAFB] font-mono text-[12px] leading-[19px] dark:bg-[#0E1117] ${className}`}
    >
      {/* Line numbers gutter */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-8 shrink-0 select-none overflow-hidden border-r border-black/[0.05] bg-[#F5F5F4]/70 py-2 pr-2 text-right text-[10.5px] leading-[19px] text-[#A1A1AA] tabular-nums dark:border-white/[0.06] dark:bg-[#10131A] dark:text-[#525A6B]"
      >
        {lines.map((num) => (
          <div key={num} className="h-[19px]">
            {num}
          </div>
        ))}
      </div>

      {/* Editor surface */}
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre py-2 pl-2.5 pr-3 font-mono text-[12px] leading-[19px] [font-variant-ligatures:none]"
        >
          {tokens.map((tok, i) => (
            <span key={i} className={TOKEN_CLASSES[tok.kind]}>
              {tok.value}
            </span>
          ))}
          {/* Trailing newline keeps scroll height aligned with textarea */}
          {value.endsWith('\n') ? '\n ' : ''}
        </pre>

        <textarea
          ref={textareaRef}
          aria-label={ariaLabel}
          value={value}
          readOnly={readOnly}
          placeholder={placeholder}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          onScroll={syncScroll}
          onSelect={captureSelection}
          onKeyUp={captureSelection}
          onClick={captureSelection}
          onBlur={captureSelection}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            lastSelectionRef.current = {
              start: e.target.selectionStart,
              end: e.target.selectionEnd,
            };
            onChange?.(e.target.value);
          }}
          className="relative z-10 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent py-2 pl-2.5 pr-3 font-mono text-[12px] leading-[19px] text-transparent caret-[#111318] outline-none placeholder:text-[#A1A1AA] selection:bg-[#2563EB]/15 dark:caret-[#ECEFF4] dark:placeholder:text-[#525A6B] dark:selection:bg-emerald-400/20 [font-variant-ligatures:none]"
        />
      </div>
    </div>
  );
});
