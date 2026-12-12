import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRightFromLine,
  Code2,
  Filter,
  Layers,
  Plus,
  Sigma,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import type { PresetType } from '../types/pipeline';

interface AddStepColumnProps {
  onAddPreset: (preset: PresetType) => void;
}

const PRESET_ICONS: Array<{ type: PresetType; icon: React.ReactNode }> = [
  { type: 'extract', icon: <ArrowRightFromLine className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> },
  { type: 'filter', icon: <Filter className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" /> },
  { type: 'map', icon: <Layers className="h-4 w-4 text-[#7C3AED] dark:text-[#C084FC]" /> },
  { type: 'reduce', icon: <Sigma className="h-4 w-4 text-[#D97706] dark:text-[#FBBF24]" /> },
  { type: 'custom', icon: <Code2 className="h-4 w-4 text-[#52525B] dark:text-[#9CA3AF]" /> },
];

export function AddStepColumn({ onAddPreset }: AddStepColumnProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <aside
      ref={wrapRef}
      aria-label={t.addStepHeading}
      className="relative z-20 flex h-full w-10 shrink-0 flex-col items-center border-l border-black/[0.07] bg-[#F4F4F2]/95 px-1 py-2.5 shadow-[-6px_0_16px_-12px_rgba(17,19,24,0.12)] backdrop-blur-sm dark:border-white/[0.07] dark:bg-[#0B0D11]/95 dark:shadow-[-8px_0_20px_-12px_rgba(0,0,0,0.6)]"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.addStepTitle}
        title={t.addStepTitle}
        className={`flex h-full w-full flex-col items-center justify-center rounded-xl border border-dashed transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318]/40 dark:focus-visible:ring-emerald-400/50 ${
          open
            ? 'border-[#111318]/35 bg-white text-[#111318] shadow-[0_6px_18px_-8px_rgba(17,19,24,0.12)] dark:border-emerald-400/40 dark:bg-[#141821] dark:text-[#ECEFF4]'
            : 'border-black/[0.13] bg-white/80 text-[#52525B] hover:border-black/30 hover:bg-white hover:text-[#111318] dark:border-white/[0.12] dark:bg-[#12151C]/80 dark:text-[#8E96A4] dark:hover:border-white/25 dark:hover:bg-[#161B24] dark:hover:text-[#ECEFF4]'
        }`}
      >
        <motion.span
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111318] text-white shadow-[0_2px_6px_rgba(17,19,24,0.2)] dark:bg-[#ECEFF4] dark:text-[#0B0D11] dark:shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={t.addStepHeading}
            initial={{ opacity: 0, scale: 0.94, x: 8 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.94, x: 8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            style={{ transformOrigin: 'right top' }}
            className="absolute right-full top-2.5 z-40 mr-2 w-52 rounded-xl border border-black/[0.09] bg-white p-1 shadow-[0_20px_48px_-12px_rgba(17,19,24,0.18),0_4px_12px_-2px_rgba(17,19,24,0.06)] dark:border-white/[0.1] dark:bg-[#161B24] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.7)]"
          >
            {PRESET_ICONS.map(({ type, icon }) => {
              const meta = t.presets[type];
              return (
                <button
                  key={type}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onAddPreset(type);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#F4F4F2] focus-visible:outline-none focus-visible:bg-[#F4F4F2] dark:hover:bg-white/[0.07] dark:focus-visible:bg-white/[0.07]"
                >
                  <span className="shrink-0">{icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[#111318] leading-tight dark:text-[#ECEFF4]">
                      {meta.label}
                    </span>
                    <span className="block truncate text-[10.5px] text-[#71717A] leading-tight dark:text-[#8E96A4]">
                      {meta.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
