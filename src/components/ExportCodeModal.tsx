import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { formatExportModalDesc } from '../i18n/translations';
import { CodeEditor } from './CodeEditor';

interface ExportCodeModalProps {
  open: boolean;
  code: string;
  activeStepCount: number;
  onClose: () => void;
}

export function ExportCodeModal({
  open,
  code,
  activeStepCount,
  onClose,
}: ExportCodeModalProps) {
  const { locale, t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadJs = () => {
    const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jsonflux-transform.js';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-code-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/30 p-4 backdrop-blur-xs dark:bg-black/65"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-black/[0.09] bg-white shadow-[0_24px_64px_-16px_rgba(17,19,24,0.22)] dark:border-white/[0.1] dark:bg-[#12151C] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.75)]"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-4 py-3 dark:border-white/[0.07]">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2
                  id="export-code-title"
                  className="text-sm font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#ECEFF4] whitespace-nowrap"
                >
                  {t.exportModalTitle}
                </h2>
                <p className="truncate text-xs text-[#71717A] dark:text-[#8E96A4]">
                  {formatExportModalDesc(activeStepCount, locale)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeModalAria}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8E96A4] dark:hover:bg-white/[0.08] dark:hover:text-[#ECEFF4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111318]/40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Code Preview */}
            <div className="h-[430px] overflow-hidden border-b border-black/[0.06] dark:border-white/[0.07]">
              <CodeEditor
                value={code}
                language="js"
                readOnly
                ariaLabel="Exported standalone ES6 code"
              />
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-1.5 bg-white px-4 py-2.5 dark:bg-[#12151C]">
              <button
                type="button"
                onClick={handleDownloadJs}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.09] bg-white px-2.5 py-1.5 text-xs font-medium text-[#27272A] shadow-[0_1px_2px_rgba(17,19,24,0.04)] transition-colors hover:border-black/20 hover:bg-[#FAFAFB] hover:text-[#111318] dark:border-white/[0.1] dark:bg-[#161B24] dark:text-[#D1D5DB] dark:hover:border-white/25 dark:hover:bg-[#1C222E] dark:hover:text-white whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.downloadJs}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(17,19,24,0.16)] transition-all duration-150 hover:bg-[#22252F] active:scale-[0.98] dark:bg-[#ECEFF4] dark:text-[#0B0D11] dark:hover:bg-white whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.copiedToClipboard}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t.copyEs6Code}</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
