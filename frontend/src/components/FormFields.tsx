import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from './ui'

/** Labelled form control with its error (or hint) underneath. */
export function Field({ id, label, required, optional, error, hint, className, compact, children }: {
  id: string
  label: string
  required?: boolean
  optional?: boolean
  error?: string
  hint?: string
  className?: string
  compact?: boolean
  children: ReactNode
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={cn('label', compact && 'whitespace-nowrap text-xs')}>
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
        {optional && <span className="ml-1.5 text-xs font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/** Text box shown under a dropdown when "Other" is chosen; focused as soon as it appears. */
export function ManualEntry({ id, label, placeholder, value, onChange, onBlur, error }: {
  id: string
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  error?: string
}) {
  return (
    <div className="rounded-md border-l-[3px] border-gold-500 bg-gold-50/60 py-2 pl-3 pr-2">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-ink">
        {label}<span className="ml-0.5 text-red-600">*</span>
      </label>
      <input
        id={id}
        className={cn('input', error && 'input-error')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={150}
        autoFocus
        autoComplete="off"
      />
      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
        </p>
      )}
    </div>
  )
}
