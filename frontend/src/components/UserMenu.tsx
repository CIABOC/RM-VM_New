import { ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ACCOUNT_BUTTON_LABELS, ROLE_LABELS } from '../lib/access'
import { cn } from './ui'

/**
 * One account button in the top bar ("Reception", "Gate Officer" or "Administration"). Clicking it
 * opens a small menu with the signed-in user, My account and Logout.
 */
export function UserMenu({ accountPath, onLogout }: { accountPath: string; onLogout: () => void }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  // Close when the page changes, on a click outside, or with Escape.
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null
  const label = ACCOUNT_BUTTON_LABELS[user.role]

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-2.5 rounded-lg border border-white/20 py-1.5 pl-1.5 pr-3 text-sm font-semibold text-white transition-colors',
          'hover:border-gold-500 hover:bg-white/10',
          open && 'border-gold-500 bg-white/10',
        )}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-500/20 text-gold-400">
          <UserRound className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="max-sm:sr-only">{label}</span>
        <ChevronDown className={cn('h-4 w-4 text-white/70 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-white text-ink shadow-xl"
        >
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold text-navy-900">{user.fullName}</p>
            <p className="truncate text-xs text-muted">{user.username} · {ROLE_LABELS[user.role]}</p>
          </div>
          <div className="py-1">
            <Link
              to={accountPath}
              role="menuitem"
              className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink transition-colors hover:bg-soft-50"
            >
              <KeyRound className="h-4 w-4 text-navy-700" aria-hidden="true" /> My account
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onLogout()
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
