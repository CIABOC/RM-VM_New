import { Loader2 } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import type { CustodyStatus, VisitorCustodyStatus, VisitorStatus } from '../api/types'

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('animate-spin', className ?? 'h-4 w-4')} aria-hidden="true" />
}

/** Official CIABOC emblem (national emblem of Sri Lanka, as used by CIABOC). */
export function Emblem({ className }: { className?: string }) {
  return <img src="/emblem.svg" alt="CIABOC emblem" className={cn('select-none object-contain', className)} draggable={false} />
}

// ------------------------------------------------------------------ status badges

const badgeBase = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold'

export function VisitorStatusBadge({ status }: { status: VisitorStatus }) {
  return status === 'INSIDE' ? (
    <span className={cn(badgeBase, 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20')}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
      Inside
    </span>
  ) : (
    <span className={cn(badgeBase, 'bg-slate-100 text-slate-600 ring-1 ring-slate-400/20')}>Checked out</span>
  )
}

const custodyStyles: Record<VisitorCustodyStatus, { label: string; className: string }> = {
  NOT_REQUIRED: { label: 'Not required', className: 'bg-slate-50 text-slate-500 ring-1 ring-slate-300/40' },
  PENDING_RELEASE: { label: 'Pending release', className: 'bg-amber-50 text-amber-800 ring-1 ring-amber-500/30' },
  RELEASED: { label: 'Released', className: 'bg-soft-50 text-navy-700 ring-1 ring-navy-700/15' },
}

export function CustodyStatusBadge({ status, count }: { status: VisitorCustodyStatus | CustodyStatus; count?: number }) {
  const style = custodyStyles[status]
  return (
    <span className={cn(badgeBase, style.className)}>
      {style.label}
      {status === 'PENDING_RELEASE' && count !== undefined && count > 0 ? ` (${count})` : ''}
    </span>
  )
}

// ------------------------------------------------------------------ alerts

type AlertTone = 'error' | 'warning' | 'info' | 'success'

const alertTones: Record<AlertTone, string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-soft bg-soft-50 text-navy-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
}

export function Alert({ tone, icon, title, children, className }: {
  tone: AlertTone
  icon?: ReactNode
  title?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', alertTones[tone], className)}>
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(Boolean(title) && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ modal

export function Modal({ open, onClose, title, children, footer, size = 'md', labelledBy = 'modal-title' }: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'md' | 'lg'
  labelledBy?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const t = window.setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panelRef.current
      target?.focus()
    }, 0)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.clearTimeout(t)
      previouslyFocused?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/50 p-4 pt-[10vh]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cn('relative w-full rounded-xl bg-white shadow-2xl outline-none', size === 'lg' ? 'max-w-2xl' : 'max-w-lg')}
      >
        <div className="border-b border-line px-6 py-4">
          <h2 id={labelledBy} className="text-lg font-semibold text-navy-900">{title}</h2>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-3 rounded-b-xl border-t border-line bg-page/60 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ misc

export function SectionTitle({ icon, children, aside }: { icon?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {icon && <span className="flex h-8 w-8 items-center justify-center rounded-md bg-gold-50 text-gold-600">{icon}</span>}
        <h2 className="text-base font-semibold text-navy-900">{children}</h2>
      </div>
      {aside}
    </div>
  )
}

export function DetailItem({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-ink">{children}</dd>
    </div>
  )
}
