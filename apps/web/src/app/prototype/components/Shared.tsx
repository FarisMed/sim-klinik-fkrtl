import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, X } from 'lucide-react';
import type { Tone } from '../data';

export function Button({
  children,
  variant = 'primary',
  size = 'normal',
  icon: Icon,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'normal' | 'small';
  icon?: LucideIcon;
}) {
  return (
    <button className={`button button-${variant} button-${size} ${className}`} {...props}>
      {Icon && <Icon size={16} strokeWidth={1.9} />}
      <span>{children}</span>
    </button>
  );
}

export function PageHeader({
  title,
  subtitle,
  eyebrow = 'SIM KLINIK UTAMA',
  actions,
}: {
  title: string;
  subtitle: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {actions && <div className="page-heading-actions">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action && <div className="panel-action">{action}</div>}
      </div>
      <div className={`panel-body ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function Badge({ children, tone = 'slate', dot = false }: { children: ReactNode; tone?: Tone; dot?: boolean }) {
  return <span className={`badge badge-${tone}`}>{dot && <span className="badge-dot" />}{children}</span>;
}

export function StatCard({
  label,
  value,
  note,
  delta,
  icon: Icon,
  tone = 'teal',
}: {
  label: string;
  value: string;
  note: string;
  delta?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  return (
    <article className="stat-card">
      <div className="stat-topline">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon stat-icon-${tone}`}><Icon size={17} strokeWidth={1.9} /></span>
      </div>
      <div className="stat-value-row">
        <strong>{value}</strong>
        {delta && <span className="stat-delta"><ArrowUpRight size={13} />{delta}</span>}
      </div>
      <div className="stat-note">{note}</div>
    </article>
  );
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`modal-card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="icon-button" type="button" aria-label="Tutup" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-content">{children}</div>
      </section>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder = 'Cari pasien, RM, poli…' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <label className="table-search">
      <span className="sr-only">Cari</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function Avatar({ initials, image = false, size = 'normal' }: { initials: string; image?: boolean; size?: 'normal' | 'small' }) {
  if (image) return <span className={`avatar avatar-${size} avatar-initials`}>{initials}</span>;
  return <span className={`avatar avatar-${size} avatar-initials`}>{initials}</span>;
}

export function InlineLink({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return <button className="inline-link" type="button" onClick={onClick}>{children}<ArrowUpRight size={14} /></button>;
}
