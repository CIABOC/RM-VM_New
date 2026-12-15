import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Eye,
  FilterX,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toApiError } from '../api/client'
import { dashboardApi, lookupApi, visitorApi } from '../api/endpoints'
import type { Department, Page, VisitorStatus, VisitorSummary } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { CheckoutDialog, type CheckoutTarget } from '../components/CheckoutDialog'
import { DateInput } from '../components/DateInput'
import { DeleteVisitorDialog, type DeleteVisitorTarget } from '../components/DeleteVisitorDialog'
import { VisitorDetailsDrawer } from '../components/VisitorDetailsDrawer'
import { Alert, cn, CustodyStatusBadge, Spinner, VisitorStatusBadge } from '../components/ui'
import { formatDateTime, todayIso } from '../lib/format'

const PAGE_SIZE = 20

/**
 * Most recent check-in first (ties: the later registration first), the same order as the backend.
 * Status plays no part, so checking a visitor out never moves their row.
 */
function byCheckInTime(a: VisitorSummary, b: VisitorSummary): number {
  const diff = Date.parse(b.checkInTime) - Date.parse(a.checkInTime)
  return diff !== 0 ? diff : b.id - a.id
}

export function VisitorsPage() {
  const { user } = useAuth()
  /** Reception checks visitors in and out; administrators have view-only access. */
  const canManage = user?.role === 'RECEPTIONIST'
  /** Only administrators may delete visit records. */
  const isAdmin = user?.role === 'ADMIN'
  const [deleteTarget, setDeleteTarget] = useState<DeleteVisitorTarget | null>(null)
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const date = params.get('date') ?? ''
  const status = (params.get('status') ?? '') as VisitorStatus | ''
  const departmentId = params.get('departmentId') ?? ''
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)

  const [searchText, setSearchText] = useState(q)
  const [departments, setDepartments] = useState<Department[]>([])
  const [data, setData] = useState<Page<VisitorSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [insideCount, setInsideCount] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [detailsId, setDetailsId] = useState<number | null>(null)
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null)

  const setFilter = useCallback(
    (key: string, value: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set(key, value)
          else next.delete(key)
          if (key !== 'page') next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  // Debounce the search box into the URL (and therefore the query).
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchText.trim() !== q) setFilter('q', searchText.trim())
    }, 300)
    return () => window.clearTimeout(t)
  }, [searchText, q, setFilter])

  useEffect(() => {
    lookupApi.departments().then(setDepartments).catch(() => setDepartments([]))
  }, [])

  const refresh = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    visitorApi
      .list(
        { q, date, status, departmentId: departmentId ? Number(departmentId) : '', page, size: PAGE_SIZE },
        controller.signal,
      )
      .then((result) => {
        setData(result)
        setError(null)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(toApiError(err).message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    dashboardApi.statistics().then((s) => setInsideCount(s.currentlyInside)).catch(() => {})
    return () => controller.abort()
  }, [q, date, status, departmentId, page, reloadKey])

  const hasFilters = Boolean(q || date || status || departmentId)
  const clearFilters = () => {
    setSearchText('')
    setParams(new URLSearchParams(), { replace: true })
  }

  const rows = useMemo(() => (data ? [...data.content].sort(byCheckInTime) : []), [data])

  const range = useMemo(() => {
    if (!data || data.totalElements === 0) return null
    const from = data.page * data.size + 1
    return { from, to: from + data.content.length - 1 }
  }, [data])

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Visitors Details</h1>
          <p className="mt-1 text-sm text-muted">Search, view and check out visitors.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setFilter('status', status === 'INSIDE' ? '' : 'INSIDE')}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
              status === 'INSIDE'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-emerald-600/30 bg-emerald-50 text-emerald-800 hover:border-emerald-600/60',
            )}
            aria-pressed={status === 'INSIDE'}
          >
            <DoorOpen className="h-4 w-4" />
            {insideCount ?? '–'} currently inside
          </button>
          {canManage && (
            <Link to="/check-in" className="btn btn-primary">
              <UserPlus className="h-4 w-4" /> Check In Visitor
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(260px,2fr)_170px_170px_minmax(200px,1.3fr)_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10"
              placeholder="Search by visitor name or NIC / passport no."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              aria-label="Search by visitor name or NIC / passport number"
              autoFocus
            />
          </div>
          <DateInput
            className="input"
            value={date}
            max={todayIso()}
            onChange={(iso) => setFilter('date', iso)}
            aria-label="Check-in date"
          />
          <select className="input" value={status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Visitor status">
            <option value="">All statuses</option>
            <option value="INSIDE">Inside</option>
            <option value="CHECKED_OUT">Checked out</option>
          </select>
          <select className="input" value={departmentId} onChange={(e) => setFilter('departmentId', e.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.departmentName}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button className="btn btn-secondary px-3" onClick={() => setFilter('date', date === todayIso() ? '' : todayIso())}
              aria-pressed={date === todayIso()}>
              Today
            </button>
            <button className="btn btn-secondary px-3" onClick={clearFilters} disabled={!hasFilters} title="Clear filters" aria-label="Clear filters">
              <FilterX className="h-4 w-4" />
            </button>
            <button className="btn btn-secondary px-3" onClick={refresh} title="Refresh" aria-label="Refresh list">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </button>
          </div>
        </div>
      </div>

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-sm">
            <thead>
              <tr className="border-b border-line bg-page/70 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th className="px-3 py-3">Visitor Ref.</th>
                <th className="px-3 py-3">NIC / Passport</th>
                <th className="px-3 py-3">Visitor Name</th>
                <th className="px-3 py-3" aria-sort="descending" title="Sorted by check-in time, most recent first">
                  <span className="inline-flex items-center gap-1 text-navy-800">
                    Check-in <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </th>
                <th className="px-3 py-3">Check-out</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Device Custody</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((v) => (
                <tr
                  key={v.id}
                  className={cn(
                    'group cursor-pointer transition-colors hover:bg-soft-50/70',
                    v.status === 'INSIDE' && 'bg-gold-50/30',
                  )}
                  onClick={() => setDetailsId(v.id)}
                >
                  <td className={cn('relative whitespace-nowrap px-3 py-3 font-mono text-xs font-semibold text-navy-800',
                    v.status === 'INSIDE' && 'before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gold-500')}>
                    {v.visitorReference}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-xs tracking-wide text-ink">{v.identificationNumberMasked}</td>
                  <td className="max-w-[280px] px-3 py-3">
                    <p className="truncate font-medium text-ink">{v.fullName}</p>
                    {(v.departmentName || v.personToMeetName) && (
                      <p className="truncate text-xs text-muted"
                        title={[v.departmentName, v.personToMeetName].filter(Boolean).join(' · ')}>
                        {[v.departmentName, v.personToMeetName].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink">{formatDateTime(v.checkInTime)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{formatDateTime(v.checkOutTime)}</td>
                  <td className="px-3 py-3"><VisitorStatusBadge status={v.status} /></td>
                  <td className="px-3 py-3"><CustodyStatusBadge status={v.custodyStatus} count={v.pendingCustodyCount} /></td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        className="rounded-md p-1.5 text-muted transition-colors hover:bg-soft hover:text-navy-800"
                        onClick={() => setDetailsId(v.id)}
                        title="View details"
                        aria-label={`View details of ${v.fullName}`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {isAdmin && (
                        <button
                          className="rounded-md p-1.5 text-muted transition-colors hover:bg-red-50 hover:text-red-700"
                          onClick={() => setDeleteTarget({ id: v.id, fullName: v.fullName, visitorReference: v.visitorReference })}
                          title="Delete record"
                          aria-label={`Delete the record of ${v.fullName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      {canManage && v.status === 'INSIDE' && (
                        <button
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-navy-800/20 bg-white px-2.5 py-1 text-xs font-semibold text-navy-800 transition-colors hover:border-navy-800 hover:bg-navy-800 hover:text-white"
                          onClick={() => setCheckoutTarget({ id: v.id, fullName: v.fullName, visitorReference: v.visitorReference })}
                          aria-label={`Check out ${v.fullName}`}
                        >
                          <LogOut className="h-3.5 w-3.5" /> Check out
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && !data && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted"><Spinner /> Loading visitors…</div>
        )}
        {data && data.content.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-soft-50 text-navy-700">
              <Users className="h-6 w-6" />
            </span>
            <p className="mt-3 font-medium text-ink">{hasFilters ? 'No visitors match these filters' : 'No visitors checked in yet'}</p>
            {hasFilters && (
              <button className="btn btn-ghost mt-2" onClick={clearFilters}>Clear filters</button>
            )}
          </div>
        )}

        {/* Pagination */}
        {data && data.totalElements > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
            <p className="text-muted">
              Showing <span className="font-medium text-ink">{range?.from}–{range?.to}</span> of{' '}
              <span className="font-medium text-ink">{data.totalElements}</span> visitors
            </p>
            <div className="flex items-center gap-2">
              <button className="btn btn-secondary px-3 py-1.5" disabled={page === 0 || loading}
                onClick={() => setFilter('page', String(page - 1))} aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 tabular-nums text-ink">Page {data.page + 1} of {Math.max(1, data.totalPages)}</span>
              <button className="btn btn-secondary px-3 py-1.5" disabled={page + 1 >= data.totalPages || loading}
                onClick={() => setFilter('page', String(page + 1))} aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <VisitorDetailsDrawer
        visitorId={detailsId}
        readOnly={!canManage}
        onDelete={isAdmin ? (v) => setDeleteTarget({ id: v.id, fullName: v.fullName, visitorReference: v.visitorReference }) : undefined}
        onClose={() => setDetailsId(null)}
        onCheckout={(v) => setCheckoutTarget({ id: v.id, fullName: v.fullName, visitorReference: v.visitorReference })}
        onChanged={refresh}
      />
      <DeleteVisitorDialog
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => {
          setDeleteTarget(null)
          setDetailsId(null)
          refresh()
        }}
      />
      <CheckoutDialog
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onCheckedOut={() => {
          setCheckoutTarget(null)
          setDetailsId(null)
          refresh()
        }}
      />
    </div>
  )
}
