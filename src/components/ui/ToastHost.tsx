import { useEffect } from 'react';
import { TOAST_DURATION_MS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useToastStore, type Toast } from '@/stores/useToastStore';

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const t = setTimeout(() => dismiss(toast.id), TOAST_DURATION_MS);
    return () => clearTimeout(t);
  }, [toast.id, dismiss]);
  return (
    <div
      className={cn(
        'pointer-events-auto rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-card',
        toast.kind === 'error' ? 'bg-red-700' : toast.kind === 'success' ? 'bg-emerald-700' : 'bg-slate-900',
      )}
    >
      {toast.message}
    </div>
  );
}

/** Góc dưới phải, role=status aria-live=polite, hàng đợi (FE.md §3.3). */
export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
