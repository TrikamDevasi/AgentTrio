import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_TRANSITION } from '../../lib/motion';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'success' | 'info' | 'warning';
}

interface ToastRegionProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'success'
                ? CheckCircle2
                : Info;
          const iconColor =
            toast.tone === 'warning'
              ? 'text-[var(--status-warning)]'
              : toast.tone === 'success'
                ? 'text-[var(--status-success)]'
                : 'text-[var(--accent)]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={UI_TRANSITION}
              className="pointer-events-auto bg-[var(--text-primary)] text-white rounded-xl px-4 py-3 shadow-[var(--shadow-floating)] flex items-center gap-3 text-xs font-medium"
            >
              <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} strokeWidth={2} aria-hidden="true" />
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="text-white/60 hover:text-white p-0.5 rounded cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
