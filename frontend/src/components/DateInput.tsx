import { CalendarDays } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from './ui'

/** Shows an ISO date (yyyy-mm-dd) as yyyy/mm/dd. */
function isoToDisplay(iso: string): string {
  return iso ? iso.replace(/-/g, '/') : ''
}

/** Formats raw typing as yyyy/mm/dd, inserting the slashes as digits are entered. */
function formatTyping(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('/')
}

/** Returns the ISO date for a complete, real yyyy/mm/dd entry, otherwise ''. */
function displayToIso(text: string): string {
  const match = /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(text)
  if (!match) return ''
  const [, y, m, d] = match.map(Number)
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return ''
  return `${match[1]}-${match[2]}-${match[3]}`
}

/**
 * A date field that always reads yyyy/mm/dd, whatever the workstation locale.
 * `value` and `onChange` use ISO dates (yyyy-mm-dd), the same as a native date input:
 * an incomplete or impossible entry is reported as ''.
 * The calendar button opens the browser's own date picker.
 */
export function DateInput({
  id,
  value,
  onChange,
  onBlur,
  min,
  max,
  className,
  'aria-label': ariaLabel,
}: {
  id?: string
  value: string
  onChange: (iso: string) => void
  onBlur?: () => void
  min?: string
  max?: string
  className?: string
  'aria-label'?: string
}) {
  const [text, setText] = useState(() => isoToDisplay(value))
  const lastEmitted = useRef(value)
  const pickerRef = useRef<HTMLInputElement>(null)

  // Follow changes made from outside (autofill, "Today", clearing filters).
  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value
      setText(isoToDisplay(value))
    }
  }, [value])

  const emit = (iso: string) => {
    if (iso === lastEmitted.current) return
    lastEmitted.current = iso
    onChange(iso)
  }

  const openPicker = () => {
    const picker = pickerRef.current
    if (!picker) return
    try {
      picker.showPicker()
    } catch {
      picker.focus()
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="yyyy/mm/dd"
        maxLength={10}
        className={cn(className, 'pr-10 tabular-nums')}
        value={text}
        aria-label={ariaLabel}
        onChange={(e) => {
          const next = formatTyping(e.target.value)
          setText(next)
          emit(displayToIso(next))
        }}
        onBlur={onBlur}
      />
      {/* Invisible native input, used only to show the browser's calendar under the field. */}
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          setText(isoToDisplay(e.target.value))
          emit(e.target.value)
          onBlur?.()
        }}
      />
      <button
        type="button"
        onClick={openPicker}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:bg-page hover:text-ink"
        aria-label="Open calendar"
        title="Open calendar"
      >
        <CalendarDays className="h-4 w-4" />
      </button>
    </div>
  )
}
