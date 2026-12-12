import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Code2,
  Download,
  FileJson2,
  FileSpreadsheet,
  Moon,
  RotateCcw,
  Share2,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { formatDataSummaryLabel, type Locale } from '../i18n/translations';
import { useTheme } from '../theme/ThemeContext';
import type { DataSummary, StepExecutionResult, TransformStep } from '../types/pipeline';

interface HeaderProps {
  sourceSummary: DataSummary;
  sourceHasError: boolean;
  steps: TransformStep[];
  results: StepExecutionResult[];
  activeColumnId: string | null;
  onSelectColumn: (columnId: string) => void;
  onOpenExportCode: () => void;
  onSharePipeline: () => void;
  onExportFinalJson: () => void;
  onExportFinalCsv: () => void;
  onResetDemo: () => void;
  onLocaleChange?: (next: Locale) => void;
}

/**
 * Bespoke JSONFlux architectural emblem: JSON source brace feeding dual Bezier flux streams
 */
function BrandMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0 rounded-[6.5px] shadow-[0_1px_2px_rgba(17,19,24,0.16)] dark:shadow-[0_1px_4px_rgba(0,0,0,0.5)]"
    >
      <defs>
        <linearGradient id="jf-header-bg" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E222B" />
          <stop offset="100%" stopColor="#0D0F14" />
        </linearGradient>
        <linearGradient id="jf-header-stream" x1="12.5" y1="16" x2="25" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="url(#jf-header-bg)" />
      <rect x="1" y="1" width="30" height="30" rx="8" stroke="#FFFFFF" strokeOpacity="0.14" />
      <path
        d="M11.6 8.5C9.4 8.5 8.9 9.8 8.9 11.7V13.4C8.9 14.8 7.9 15.7 6.8 16C7.9 16.3 8.9 17.2 8.9 18.6V20.3C8.9 22.2 9.4 23.5 11.6 23.5"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 16C16.2 16 16.8 10.5 20.4 10.5H23.2"
        stroke="#FFFFFF"
        strokeOpacity="0.88"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M13 16C16.2 16 16.8 21.5 20.4 21.5H23.2"
        stroke="url(#jf-header-stream)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="13" cy="16" r="1.75" fill="#FFFFFF" />
      <circle cx="24" cy="10.5" r="2.1" fill="#FFFFFF" />
      <circle cx="24" cy="21.5" r="2.2" fill="#34D399" />
    </svg>
  );
}

export function Header({
  sourceSummary,
  sourceHasError,
  steps,
  results,
  activeColumnId,
  onSelectColumn,
  onOpenExportCode,
  onSharePipeline,
  onExportFinalJson,
  onExportFinalCsv,
  onResetDemo,
  onLocaleChange,
}: HeaderProps) {
  const { locale, setLocale, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleSelectLocale = (next: Locale) => {
    if (next === locale) return;
    setLocale(next);
    onLocaleChange?.(next);
  };

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [exportMenuOpen]);

  return (
    <header className="relative z-30 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-black/[0.065] bg-[#F4F4F2]/94 px-3 backdrop-blur-md dark:border-white/[0.07] dark:bg-[#0B0D11]/92">
      {/* Zone 1: Compact Brand Mark */}
      <div
        title={t.localBadge}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap"
      >
        <BrandMark />
        <span className="text-[14px] font-bold tracking-[-0.02em] text-[#111318] dark:text-[#ECEFF4]">
          JSONFlux
        </span>
      </div>

      {/* Zone 2: Scrollable Compact Breadcrumb Trail */}
      <nav
        aria-label={t.navAria}
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto py-0.5"
      >
        <button
          type="button"
          onClick={() => onSelectColumn('source')}
          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:focus-visible:ring-emerald-400/50 ${
            activeColumnId === 'source'
              ? 'bg-white text-[#111318] shadow-[0_1px_2px_rgba(17,19,24,0.08)] dark:bg-[#191E29] dark:text-[#ECEFF4] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]'
              : 'text-[#52525B] hover:bg-black/[0.045] hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-[#ECEFF4]'
          }`}
        >
          <span className="font-medium">{t.sourceShort}</span>
          <span
            className={`font-mono text-[10.5px] font-medium tabular-nums ${
              sourceHasError
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            [{formatDataSummaryLabel(sourceSummary, locale)}]
          </span>
        </button>

        {steps.map((step, index) => {
          const res = results[index];
          const hasErr = Boolean(res?.error);
          const isActive = activeColumnId === step.id;

          return (
            <React.Fragment key={step.id}>
              <ChevronRight className="h-3 w-3 shrink-0 text-black/20 dark:text-white/20" aria-hidden="true" />
              <button
                type="button"
                onClick={() => onSelectColumn(step.id)}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:focus-visible:ring-emerald-400/50 ${
                  isActive
                    ? 'bg-white text-[#111318] shadow-[0_1px_2px_rgba(17,19,24,0.08)] dark:bg-[#191E29] dark:text-[#ECEFF4] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]'
                    : 'text-[#52525B] hover:bg-black/[0.045] hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-[#ECEFF4]'
                } ${!step.enabled ? 'opacity-50' : ''}`}
              >
                <span className="font-mono text-[10.5px] text-[#A1A1AA] dark:text-[#64748B] tabular-nums">
                  {index + 1}.
                </span>
                <span
                  className={`max-w-[140px] truncate font-medium ${
                    !step.enabled ? 'line-through' : ''
                  }`}
                >
                  {step.name || t.untitledStep}
                </span>
                {hasErr ? (
                  <span className="inline-flex items-center gap-0.5 font-mono text-[10.5px] font-medium text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-3 w-3" />
                  </span>
                ) : (
                  <span className="font-mono text-[10.5px] font-medium text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                    [{res ? formatDataSummaryLabel(res.outputSummary, locale) : '...'}]
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Zone 3: Icon-First Utility Cluster + Compact Primary ES6 CTA + Theme + EN/中 */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onSharePipeline}
          aria-label={t.sharePipeline}
          title={t.sharePipelineTitle}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-emerald-600 shadow-[0_1px_2px_rgba(17,19,24,0.04)] transition-all duration-150 hover:border-black/20 hover:bg-[#FAFAFB] active:scale-[0.96] dark:border-white/[0.08] dark:bg-[#141821] dark:text-emerald-400 dark:hover:border-white/20 dark:hover:bg-[#1A1F2B] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:focus-visible:ring-emerald-400/50"
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setExportMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={exportMenuOpen}
            aria-label={t.exportData}
            title={t.exportData}
            className="inline-flex h-7 items-center justify-center gap-0.5 rounded-lg border border-black/[0.08] bg-white px-1.5 text-[#52525B] shadow-[0_1px_2px_rgba(17,19,24,0.04)] transition-all duration-150 hover:border-black/20 hover:bg-[#FAFAFB] hover:text-[#111318] active:scale-[0.96] dark:border-white/[0.08] dark:bg-[#141821] dark:text-[#9CA3AF] dark:hover:border-white/20 dark:hover:bg-[#1A1F2B] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
          >
            <Download className="h-3.5 w-3.5" />
            <ChevronDown
              className={`h-2.5 w-2.5 text-[#A1A1AA] transition-transform duration-200 dark:text-[#64748B] ${
                exportMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <AnimatePresence>
            {exportMenuOpen && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, scale: 0.95, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -4 }}
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 top-full z-40 mt-1.5 w-32 rounded-xl border border-black/[0.09] bg-white p-1 shadow-[0_16px_40px_-10px_rgba(17,19,24,0.16),0_2px_8px_rgba(17,19,24,0.05)] dark:border-white/[0.1] dark:bg-[#161B24] dark:shadow-[0_20px_48px_-12px_rgba(0,0,0,0.65)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportFinalJson();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#27272A] transition-colors hover:bg-[#F4F4F2] hover:text-[#111318] dark:text-[#D1D5DB] dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <FileJson2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{t.downloadFinalJson}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportFinalCsv();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#27272A] transition-colors hover:bg-[#F4F4F2] hover:text-[#111318] dark:text-[#D1D5DB] dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{t.downloadFinalCsv}</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          aria-label={t.resetDemo}
          title={t.resetDemoTitle}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.07] bg-white/80 text-[#71717A] transition-all duration-150 hover:border-black/15 hover:bg-white hover:text-[#111318] active:scale-[0.96] dark:border-white/[0.08] dark:bg-[#141821] dark:text-[#8E96A4] dark:hover:border-white/20 dark:hover:bg-[#1A1F2B] dark:hover:text-[#ECEFF4] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenExportCode}
          aria-label={t.exportModalTitle}
          title={t.exportModalTitle}
          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#111318] px-2 text-[11.5px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(17,19,24,0.16)] transition-all duration-150 hover:bg-[#22252F] active:scale-[0.97] dark:bg-[#ECEFF4] dark:text-[#0B0D11] dark:shadow-[0_1px_4px_rgba(0,0,0,0.4)] dark:hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] focus-visible:ring-offset-1 focus-visible:ring-offset-[#F4F4F2] dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-[#0B0D11]"
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>{t.exportEs6Code}</span>
        </button>

        {/* Compact Dark / Light Skin Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
          title={theme === 'dark' ? t.switchToLight : t.switchToDark}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.07] bg-white/80 text-[#71717A] transition-all duration-150 hover:border-black/15 hover:bg-white hover:text-[#111318] active:scale-[0.96] dark:border-white/[0.08] dark:bg-[#141821] dark:text-amber-300/90 dark:hover:border-white/20 dark:hover:bg-[#1A1F2B] dark:hover:text-amber-200 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 dark:focus-visible:ring-emerald-400/50"
        >
          {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        {/* Bilingual Locale Switcher (EN / 中) */}
        <div
          role="group"
          aria-label={t.languageSwitchAria}
          className="inline-flex h-7 items-center rounded-lg border border-black/[0.06] bg-[#E8E8E5]/80 p-0.5 dark:border-white/[0.07] dark:bg-[#141821] shrink-0"
        >
          {(
            [
              { code: 'en', label: 'EN', aria: 'Switch to English' },
              { code: 'zh', label: '中', aria: '切换到中文' },
            ] as const
          ).map((item) => {
            const active = locale === item.code;
            return (
              <button
                key={item.code}
                type="button"
                aria-pressed={active}
                aria-label={item.aria}
                onClick={() => handleSelectLocale(item.code)}
                className={`relative rounded-md px-1.5 py-1 text-[10.5px] font-semibold leading-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40 ${
                  active
                    ? 'text-[#111318] dark:text-[#ECEFF4]'
                    : 'text-[#71717A] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:text-[#ECEFF4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="header-locale-thumb"
                    transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgba(17,19,24,0.1)] dark:bg-[#252B3B] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
