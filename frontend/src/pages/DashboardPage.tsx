import { ArrowRight, CalendarDays, Clock, DoorOpen, LogOut as LogOutIcon, Package, Settings, UserCheck, UserPlus, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toApiError } from '../api/client'
import { dashboardApi } from '../api/endpoints'
import type { DashboardStatistics } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Alert, Spinner } from '../components/ui'
import { formatClock, formatLongDate, greeting } from '../lib/format'

const REFRESH_MS = 30_000

export function DashboardPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [now, setNow] = useState(() => new Date())
  const [stats, setStats] = useState<DashboardStatistics | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setStats(await dashboardApi.statistics())
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    load()
    const refresh = window.setInterval(load, REFRESH_MS)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(refresh)
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(tick)
  }, [])

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gold-600">{greeting(now)},</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900 sm:text-[28px]">{user?.fullName}</h1>
          <p className="mt-1.5 text-sm text-muted">Welcome to the CIABOC Visitor Management System.</p>
        </div>
        <div className="card flex items-center gap-5 px-5 py-3">
          <div className="flex items-center gap-2 text-sm text-ink">
            <CalendarDays className="h-4 w-4 text-gold-600" />
            {formatLongDate(now)}
          </div>
          <div className="h-5 w-px bg-line" />
          <div className="flex items-center gap-2 text-sm font-semibold tabular-nums text-navy-900">
            <Clock className="h-4 w-4 text-gold-600" />
            {formatClock(now)}
          </div>
        </div>
      </section>

      {/* Primary navigation cards */}
      <section className="grid gap-6 lg:grid-cols-2">
        {isAdmin ? (
        <Link
          to="/admin"
          className="group relative overflow-hidden rounded-2xl bg-navy-800 p-8 text-white shadow-lg transition-shadow hover:shadow-xl focus-visible:outline-offset-4"
        >
          <div className="absolute inset-y-0 left-0 w-1.5 bg-gold-500" />
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full border-[24px] border-white/[0.04]" aria-hidden="true" />
          <div className="relative flex h-full flex-col">
            <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-gold-500 text-navy-950 shadow-md">
              <Settings className="h-8 w-8" strokeWidth={2} />
            </span>
            <h2 className="mt-6 text-2xl font-semibold tracking-tight">Administration</h2>
            <p className="mt-2 max-w-md text-[15px] text-white/75">Manage user accounts and the check-in form options.</p>
            <span className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-gold-400 transition-[gap] group-hover:gap-3">
              Open administration <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
        ) : (
        <Link
          to="/check-in"
          className="group relative overflow-hidden rounded-2xl bg-navy-800 p-8 text-white shadow-lg transition-shadow hover:shadow-xl focus-visible:outline-offset-4"
        >
          <div className="absolute inset-y-0 left-0 w-1.5 bg-gold-500" />
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full border-[24px] border-white/[0.04]" aria-hidden="true" />
          <div className="relative flex h-full flex-col">
            <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-gold-500 text-navy-950 shadow-md">
              <UserPlus className="h-8 w-8" strokeWidth={2} />
            </span>
            <h2 className="mt-6 text-2xl font-semibold tracking-tight">Check In</h2>
            <p className="mt-2 max-w-md text-[15px] text-white/75">Check in a visitor arriving at CIABOC premises.</p>
            <span className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-gold-400 transition-[gap] group-hover:gap-3">
              Check in a visitor <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
        )}

        <Link
          to="/visitors"
          className="group relative overflow-hidden rounded-2xl border border-navy-700/10 bg-white p-8 shadow-lg transition-shadow hover:shadow-xl focus-visible:outline-offset-4"
        >
          <div className="absolute inset-y-0 left-0 w-1.5 bg-navy-700" />
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full border-[24px] border-soft/60" aria-hidden="true" />
          <div className="relative flex h-full flex-col">
            <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-navy-700 text-white shadow-md">
              <Users className="h-8 w-8" strokeWidth={2} />
            </span>
            <h2 className="mt-6 text-2xl font-semibold tracking-tight text-navy-900">{isAdmin ? 'Visitors' : 'Check Out'}</h2>
            <p className="mt-2 max-w-md text-[15px] text-muted">
              {isAdmin ? 'View checked-in visitors and their visit records.' : 'Find a visitor who is inside and check them out.'}
            </p>
            <span className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-navy-700 transition-[gap] group-hover:gap-3">
              Open visitor list <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
      </section>

      {/* Today's statistics */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted">Today at a glance</h2>
          {!stats && !error && <Spinner className="h-4 w-4 text-muted" />}
        </div>
        {error && <Alert tone="error" className="mb-4">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={<UserCheck className="h-5 w-5" />} label="Checked in today" value={stats?.checkedInToday} />
          <StatCard
            icon={<DoorOpen className="h-5 w-5" />}
            label="Currently inside"
            value={stats?.currentlyInside}
            to="/visitors?status=INSIDE"
          />
          <StatCard icon={<LogOutIcon className="h-5 w-5" />} label="Checked out today" value={stats?.checkedOutToday} />
          <StatCard icon={<Package className="h-5 w-5" />} label="Items in custody" value={stats?.itemsInCustody} />
        </div>
      </section>
    </div>
  )
}

function StatCard({ icon, label, value, to }: { icon: ReactNode; label: string; value: number | undefined; to?: string }) {
  const content = (
    <div className="flex items-center gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gold-50 text-gold-600 ring-1 ring-gold-500/20">
        {icon}
      </span>
      <div>
        <p className="text-[28px] font-semibold leading-none tabular-nums text-navy-900">{value ?? '–'}</p>
        <p className="mt-1.5 text-sm text-muted">{label}</p>
      </div>
    </div>
  )
  return to ? (
    <Link to={to} className="card block px-5 py-4 transition-colors hover:border-navy-700/30">
      {content}
    </Link>
  ) : (
    <div className="card px-5 py-4">{content}</div>
  )
}
