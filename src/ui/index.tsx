import { cloneElement, isValidElement, useId, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export { default as Dialog } from './Dialog';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

// ---------- Tombol ----------
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  icon?: ReactNode;
  loading?: boolean;
};
export function Button({ variant = 'default', size = 'md', block, icon, loading, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('gf-btn', variant !== 'default' && `gf-btn--${variant}`, size !== 'md' && `gf-btn--${size}`, block && 'gf-btn--block', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="gf-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

/** Tombol ikon saja: label wajib (dibaca pembaca layar & jadi tooltip). */
export function IconButton({ label, icon, size = 'md', variant = 'ghost', className, ...rest }: Omit<ButtonProps, 'children'> & { label: string; icon: ReactNode }) {
  return (
    <Button variant={variant} size={size} className={cx('gf-iconbtn', className)} aria-label={label} title={label} {...rest}>
      {icon}
    </Button>
  );
}

// ---------- Kartu ----------
export function Card({ children, className, flush, as: Tag = 'section', ...rest }: { children: ReactNode; className?: string; flush?: boolean; as?: 'section' | 'div' | 'article' } & Record<string, unknown>) {
  return <Tag className={cx('gf-card', flush && 'gf-card--flush', className)} {...rest}>{children}</Tag>;
}

export function CardHead({ eyebrow, title, actions, titleId }: { eyebrow?: ReactNode; title: ReactNode; actions?: ReactNode; titleId?: string }) {
  return (
    <div className="gf-card-head">
      <div style={{ minWidth: 0 }}>
        {eyebrow && <div className="gf-eyebrow">{eyebrow}</div>}
        <h2 className="gf-title" id={titleId}>{title}</h2>
      </div>
      {actions && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  );
}

// ---------- Chip ----------
export type ChipTone = 'default' | 'accent' | 'danger' | 'warn' | 'info' | 'daily' | 'subs' | 'housing' | 'shopping' | 'other';
export function Chip({ tone = 'default', children, className }: { tone?: ChipTone; children: ReactNode; className?: string }) {
  return <span className={cx('gf-chip', tone !== 'default' && `gf-chip--${tone}`, className)}>{children}</span>;
}

// ---------- Progress ----------
export function Progress({ value, color, label, className }: { value: number; color?: string; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div className={cx('gf-progress', className)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <i style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

// ---------- Field ----------
/** Label + kontrol + petunjuk/error yang saling terhubung (id, aria-describedby, aria-invalid). */
export interface FieldControlProps { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }

/**
 * children berupa elemen kontrol (input/select/textarea) — atribut ditempel
 * langsung — atau fungsi `(p) => …` bila kontrol dibungkus elemen lain.
 */
export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactElement | ((p: FieldControlProps) => ReactNode); className?: string }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const p: FieldControlProps = {
    id,
    'aria-describedby': [hintId, errId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': error ? true : undefined,
  };
  const control = typeof children === 'function'
    ? children(p)
    : isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { ...p }) : children;
  return (
    <div className={cx('gf-field', className)}>
      <label className="gf-label" htmlFor={id}>{label}</label>
      {control}
      {hint && !error && <div className="gf-hint" id={hintId}>{hint}</div>}
      {error && <div className="gf-error-text" id={errId} role="alert">{error}</div>}
    </div>
  );
}

// ---------- Alert ----------
export function Alert({ tone = 'info', children, action }: { tone?: 'info' | 'danger' | 'success'; children: ReactNode; action?: ReactNode }) {
  const Icon = tone === 'danger' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`gf-alert gf-alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={16} aria-hidden="true" />
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
      {action}
    </div>
  );
}

// ---------- Segmented ----------
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string }) {
  return (
    <div className="gf-seg" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

// ---------- Kosong ----------
export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return <div className="gf-empty"><strong>{title}</strong>{children}</div>;
}

export { cx };
