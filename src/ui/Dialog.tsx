import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { currentOpener } from './opener';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** false = klik latar & Esc tidak menutup (mis. sedang menyimpan). */
  dismissible?: boolean;
  /** Elemen yang difokus pertama (selector di dalam dialog). Default: elemen fokusabel pertama. */
  initialFocus?: string;
  hideClose?: boolean;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let openCount = 0;
const stack: HTMLElement[] = [];

/**
 * Dialog aksesibel: portal ke body, role="dialog" + aria-modal, fokus terkunci,
 * Esc menutup, fokus kembali ke pembuka, scroll latar terkunci, bottom sheet di ponsel.
 */
export default function Dialog({ open, onClose, title, description, children, footer, size = 'md', dismissible = true, initialFocus, hideClose }: DialogProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissRef = useRef(dismissible);
  dismissRef.current = dismissible;

  useEffect(() => {
    if (!open) return;
    const opener = currentOpener();
    openCount++;
    document.body.style.overflow = 'hidden';

    const el = panel.current;
    // On the stack before focusing, so a dialog opened from another dialog is already the topmost one
    // when its first field takes focus (the parent's focus guard below then leaves it alone).
    if (el) stack.push(el);
    const first = (initialFocus && el?.querySelector<HTMLElement>(initialFocus)) || el?.querySelector<HTMLElement>(FOCUSABLE);
    (first || el)?.focus();
    let backwards = false;
    const onKey = (e: KeyboardEvent) => {
      // Dialog bertumpuk: hanya yang paling atas menangani keyboard.
      if (!el || stack[stack.length - 1] !== el) return;
      if (e.key === 'Escape' && dismissRef.current) {
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.key === 'Tab' && el) {
        backwards = e.shiftKey;
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(n => n.offsetParent !== null);
        if (items.length === 0) { e.preventDefault(); return; }
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstItem) { e.preventDefault(); lastItem.focus(); }
        else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); firstItem.focus(); }
      }
    };
    // Safari (macOS) skips links on Tab unless the user enabled it, so focus can step past the last
    // item without the keydown check above seeing it. Whatever the path, focus leaving the topmost
    // dialog is pulled back in.
    const onFocusIn = (e: FocusEvent) => {
      if (!el || stack[stack.length - 1] !== el || el.contains(e.target as Node)) return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(n => n.offsetParent !== null);
      (items.length ? (backwards ? items[items.length - 1] : items[0]) : el).focus();
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', onFocusIn);
      if (el) stack.splice(stack.lastIndexOf(el), 1);
      openCount--;
      if (openCount === 0) document.body.style.overflow = '';
      if (opener && document.contains(opener)) opener.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="gf-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && dismissible) onClose(); }}>
      <div
        ref={panel}
        className={`gf-dialog gf-dialog--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className="gf-dialog-head">
          <div style={{ minWidth: 0 }}>
            <h2 id={titleId} className="gf-dialog-title">{title}</h2>
            {description && <p id={descId} className="gf-dialog-desc">{description}</p>}
          </div>
          {!hideClose && (
            <button type="button" className="gf-btn gf-btn--ghost gf-iconbtn gf-btn--sm" onClick={onClose} disabled={!dismissible} aria-label="Tutup">
              <X size={16} />
            </button>
          )}
        </div>
        <div className="gf-dialog-body">{children}</div>
        {footer && <div className="gf-dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
