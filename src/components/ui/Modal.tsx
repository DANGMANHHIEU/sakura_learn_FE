import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Form dài (soạn bài): rộng hơn mặc định */
  wide?: boolean;
}

/** Ngăn xếp modal đang mở: chỉ modal TRÊN CÙNG nhận Esc / bẫy Tab (hộp thoại xác nhận mở trên form). */
const openModals: HTMLElement[] = [];

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** FE.md §11.2: role=dialog, aria-modal, aria-labelledby, Esc đóng, focus trap, trả focus, khóa scroll nền. */
export function Modal({ title, onClose, children, footer, wide }: Props) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const el = panel.current;
    if (el) openModals.push(el);
    (el?.querySelector<HTMLElement>(FOCUSABLE) ?? el)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== el) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) { e.preventDefault(); return; }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (el) { const i = openModals.indexOf(el); if (i >= 0) openModals.splice(i, 1); }
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, []);

  return createPortal(
    <div role="presentation" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`flex max-h-[90vh] w-full flex-col rounded-2xl bg-white shadow-card ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <h2 id={titleId} className="text-lg font-extrabold text-slate-900">{title}</h2>
          <button type="button" aria-label="Đóng" onClick={onClose} className="rounded-lg p-1 text-slate-600 hover:bg-slate-100">
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-slate-200 p-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
