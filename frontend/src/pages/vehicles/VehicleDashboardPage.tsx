import { AlertCircle, ArrowRight, Building2, CalendarDays, Car, CarFront, Clock, History, LogIn, LogOut, Settings, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toApiError } from '../../api/client'
import { vehicleApi } from '../../api/endpoints'
import type { GateDashboard } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { Alert, cn, Spinner } from '../../components/ui'
import { VEHICLE_ADMIN } from '../../lib/access'
import { formatClock, formatLongDate, greeting } from '../../lib/format'

const REFRESH_MS = 30_000

/** The gate at a glance: vehicles inside now and today's movements. */
export function VehicleDashboardPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // Administrators view the gate records; only vehicle managers check vehicles out.
  const insideLink = isAdmin ? '/vehicles/history?status=INSIDE' : '/vehicles/check-out'
  const [now, setNow] = useState(() => new Date())
  const [stats, setStats] = useState<GateDashboard | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setStats(await vehicleApi.dashboard())
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    void load()
    const refresh = window.setInterval(load, REFRESH_MS)
    const onFocus = () => void load()
    window.addEventListener('focus', onFocus)
    const tick = window.setInterval(() => setNow(new Date()), 15_000)
    return () => {
      window.clearInterval(refresh)
      window.clearInterval(tick)
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gold-600">{greeting(now)},</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900 sm:text-[28px]">{user?.fullName}</h1>
          <p className="mt-1.5 text-sm text-muted">Welcome to the CIABOC Vehicle Management System.</p>
        </div>
        <div className="card flex items-center gap-5 px-5 py-3">
          <div className="flex items-center gap-2 text-sm text-ink">
            <CalendarDays className="h-4 w-4 text-gold-600" aria-hidden="true" /> {formatLongDate(now)}
          </div>
          <div className="h-5 w-px bg-line" />
          <div className="flex items-center gap-2 text-sm font-semibold tabular-nums text-navy-900">
            <Clock className="h-4 w-4 text-gold-600" aria-hidden="true" /> {formatClock(now)}
          </div>
        </div>
      </section>

      {/* Primary navigation cards, as on the reception dashboard */}
      <section className="grid gap-6 lg:grid-cols-2">
        {isAdmin ? (
          <>
            <ActionCard to={VEHICLE_ADMIN} primary icon={Settings} title="Administration"
              text="Manage the company vehicles in the check-in dropdown and the vehicle manager accounts." action="Open administration" />
            <ActionCard to="/vehicles/history" icon={History} title="Gate History"
              text="View the vehicles that came in and went out through the gate." action="Open gate history" />
          </>
        ) : (
          <>
            <ActionCard to="/vehicles/check-in" primary icon={LogIn} title="Check In"
              text="Record a vehicle coming in through the gate." action="Check in a vehicle" />
            <ActionCard to="/vehicles/check-out" icon={LogOut} title="Check Out"
              text="Find a vehicle that is inside and record it going out through the gate." action="Check out a vehicle" />
          </>
        )}
      </section>

      <section aria-labelledby="gate-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="gate-heading" className="text-sm font-semibold uppercase tracking-[0.12em] text-muted">Today at a glance</h2>
          {!stats && !error && <Spinner className="h-4 w-4 text-muted" />}
        </div>
        {error && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard icon={<CarFront className="h-5 w-5" />} label="Inside now" value={stats?.insideNow} to={insideLink} tone="green" />
          <StatCard icon={<Building2 className="h-5 w-5" />} label="Company vehicles inside" value={stats?.companyVehiclesInside}
            to="/vehicles/history?status=INSIDE&type=COMPANY" />
          <StatCard icon={<Car className="h-5 w-5" />} label="Other vehicles inside" value={stats?.otherVehiclesInside}
            to="/vehicles/history?status=INSIDE&type=OTHER" tone="navy" />
          <StatCard icon={<LogIn className="h-5 w-5" />} label="Checked in today" value={stats?.checkedInToday} to="/vehicles/history" tone="navy" />
          <StatCard icon={<LogOut className="h-5 w-5" />} label="Checked out today" value={stats?.checkedOutToday}
            to="/vehicles/history?status=CHECKED_OUT" tone="slate" />
        </div>
      </section>

    </div>
  )
}

/** Large navigation card, the same design as on the reception dashboard. */
function ActionCard({ to, primary = false, icon: Icon, title, text, action }: {
  to: string
  primary?: boolean
  icon: LucideIcon
  title: string
  text: string
  action: string
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group relative overflow-hidden rounded-2xl p-8 shadow-lg transition-shadow hover:shadow-xl focus-visible:outline-offset-4',
        primary ? 'bg-navy-800 text-white' : 'border border-navy-700/10 bg-white',
      )}
    >
      <div className={cn('absolute inset-y-0 left-0 w-1.5', primary ? 'bg-gold-500' : 'bg-navy-700')} />
      <div className={cn('absolute -right-10 -top-10 h-48 w-48 rounded-full border-[24px]', primary ? 'border-white/[0.04]' : 'border-soft/60')}
        aria-hidden="true" />
      <div className="relative flex h-full flex-col">
        <span className={cn('flex h-16 w-16 items-center justify-center rounded-xl shadow-md', primary ? 'bg-gold-500 text-navy-950' : 'bg-navy-700 text-white')}>
          <Icon className="h-8 w-8" strokeWidth={2} />
        </span>
        <h2 className={cn('mt-6 text-2xl font-semibold tracking-tight', !primary && 'text-navy-900')}>{title}</h2>
        <p className={cn('mt-2 max-w-md text-[15px]', primary ? 'text-white/75' : 'text-muted')}>{text}</p>
        <span className={cn('mt-8 inline-flex items-center gap-2 text-sm font-semibold transition-[gap] group-hover:gap-3',
          primary ? 'text-gold-400' : 'text-navy-700')}>
          {action} <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  )
}

const TONES = {
  gold: 'bg-gold-50 text-gold-600 ring-gold-500/20',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  navy: 'bg-soft-50 text-navy-700 ring-navy-700/15',
  slate: 'bg-slate-100 text-slate-600 ring-slate-400/20',
}

function StatCard({ icon, label, value, to, tone = 'gold' }: {
  icon: ReactNode
  label: string
  value: number | undefined
  to: string
  tone?: keyof typeof TONES
}) {
  return (
    <Link to={to} className="card block px-5 py-4 transition-colors hover:border-navy-700/30">
      <div className="flex items-center gap-4">
        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ring-1', TONES[tone])} aria-hidden="true">{icon}</span>
        <div>
          <p className="text-[28px] font-semibold leading-none tabular-nums text-navy-900">{value ?? '–'}</p>
          <p className="mt-1.5 text-sm text-muted">{label}</p>
        </div>
      </div>
    </Link>
  )
}
