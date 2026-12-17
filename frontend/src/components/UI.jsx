import { X } from 'lucide-react'
import { initials } from '../api'

export function Avatar({ name, color = '#7C6CF2', size = 'md' }) {
  const dimensions = size === 'lg' ? 'h-11 w-11 text-xs' : size === 'sm' ? 'h-7 w-7 text-[9px]' : ''
  return <span className={`avatar ${dimensions}`} style={{ background: color }}>{initials(name)}</span>
}

export function StatusPill({ value }) {
  const label = (value || 'unknown').replaceAll('_', ' ')
  return <span className={`pill pill-${value || 'todo'}`}>{label}</span>
}

export function PriorityPill({ value }) {
  return <span className={`pill pill-${value || 'medium'}`}>{value || 'medium'}</span>
}

export function Modal({ title, subtitle, onClose, children, widthClass = '' }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`modal-panel ${widthClass}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={17} /></button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function Field({ label, children, hint, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] text-muted">{hint}</span>}
    </label>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center px-5 py-10 text-center">
      {Icon && <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-[#f0eeff] text-lavender"><Icon size={20} /></div>}
      <h3 className="font-display text-sm font-extrabold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-5 text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="mb-1 text-[10px] font-bold uppercase tracking-[.16em] text-[#958cae]">{eyebrow}</p>}
        <h1 className="font-display text-[25px] font-extrabold tracking-[-.04em] text-ink">{title}</h1>
        {description && <p className="mt-1 text-xs text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}
