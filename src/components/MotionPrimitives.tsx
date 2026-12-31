import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 520;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="tabular-nums">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'info';
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none no-print"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const barColor =
            toast.type === 'success'
              ? 'var(--ov-emerald)'
              : toast.type === 'error'
                ? '#E67D84'
                : 'var(--ov-cyan)';
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, x: 28, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="pointer-events-auto relative overflow-hidden ov-glass rounded-xl p-3.5 shadow-2xl flex items-start gap-3"
            >
              {toast.type === 'success' && (
                <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
                  <CheckCircle2 className="w-4 h-4 text-[var(--ov-emerald)] shrink-0 mt-0.5" />
                </motion.div>
              )}
              {toast.type === 'error' && (
                <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                </motion.div>
              )}
              {toast.type === 'info' && (
                <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
                  <Info className="w-4 h-4 text-[var(--ov-cyan)] shrink-0 mt-0.5" />
                </motion.div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-[var(--ov-text)]">{toast.title}</div>
                {toast.description && (
                  <div className="text-xs text-[var(--ov-text-muted)] mt-0.5 break-words">
                    {toast.description}
                  </div>
                )}
              </div>
              <button
                onClick={() => onDismiss(toast.id)}
                className="text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] p-0.5 cursor-pointer transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 4.5, ease: 'linear' }}
                className="absolute bottom-0 left-0 right-0 h-[2px] origin-left opacity-70"
                style={{ backgroundColor: barColor }}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
