import { AlertCircle, History } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toApiError } from '../../api/client'
import { vehicleApi } from '../../api/endpoints'
import type { GateEntry, GateEntryStatus, GateVehicleType, Page } from '../../api/types'
import { DateInput } from '../../components/DateInput'
import { Alert, cn, Spinner } from '../../components/ui'
import { GateStatusBadge, VehicleCell, VehicleKindBadge } from '../../components/vehicles/GateBadges'
import { Pager } from '../../components/vehicles/Pager'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/useUrlFilters'
import { SearchBox } from '../admin/adminUi'

const PAGE_SIZE = 20

/** Every vehicle through the gate, latest check-in first. Records are permanent and cannot be edited. */
export function VehicleHistoryPage() {
  const { params, q, page, searchText, setSearchText, setFilter, clear } = useUrlFilters()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const status = (params.get('status') ?? '') as GateEntryStatus | ''
  const type = (params.get('type') ?? '') as GateVehicleType | ''

  const [data, setData] = useState<Page<GateEntry> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const dateError = from && to && from > to ? 'The “from” date is after the “to” date.' : null

  useEffect(() => {
    if (dateError) return
    const controller = new AbortController()
    setLoading(true)
    vehicleApi
      .history({ q, from, to, status, type, page, size: PAGE_SIZE }, controller.signal)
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
    return () => controller.abort()
  }, [q, from, to, status, type, page, dateError])

  const hasFilters = Boolean(q || from || to || status || type)

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Gate History</h1>
        <p className="mt-1 text-sm text-muted">Every vehicle that came in and went out through the gate, latest first. Records cannot be edited.</p>
      </div>

      <div className="card mb-4 flex flex-wrap items-end gap-4 p-4">
        <div>
          <span className="label text-xs">Search</span>
          <SearchBox value={searchText} onChange={setSearchText} placeholder="Number plate, reference or note…" />
        </div>
        <div className="w-40">
          <label htmlFor="h-from" className="label text-xs">Checked in from</label>
          <DateInput id="h-from" value={from} max={to || undefined} onChange={(v) => setFilter('from', v)} className="input py-2 text-sm" />
        </div>
        <div className="w-40">
          <label htmlFor="h-to" className="label text-xs">to</label>
          <DateInput id="h-to" value={to} min={from || undefined} onChange={(v) => setFilter('to', v)} className="input py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="h-status" className="label text-xs">Status</label>
          <select id="h-status" className="input py-2 text-sm" value={status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">Inside and checked out</option>
            <option value="INSIDE">Inside now</option>
            <option value="CHECKED_OUT">Checked out</option>
          </select>
        </div>
        <div>
          <label htmlFor="h-type" className="label text-xs">Vehicles</label>
          <select id="h-type" className="input py-2 text-sm" value={type} onChange={(e) => setFilter('type', e.target.value)}>
            <option value="">All vehicles</option>
            <option value="COMPANY">Company vehicles</option>
            <option value="OTHER">Other vehicles</option>
          </select>
        </div>
        {hasFilters && <button className="btn btn-ghost" onClick={clear}>Clear filters</button>}
      </div>

      {dateError && <Alert tone="warning" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">{dateError}</Alert>}
      {error && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4" title="Could not load the history">{error}</Alert>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead>
              <tr className="border-b border-line bg-page/70 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th scope="col" className="px-4 py-3">Reference</th>
                <th scope="col" className="px-4 py-3">Vehicle</th>
                <th scope="col" className="px-4 py-3">Type</th>
                <th scope="col" className="px-4 py-3">Checked in</th>
                <th scope="col" className="px-4 py-3">Checked out</th>
                <th scope="col" className="px-4 py-3">Note</th>
                <th scope="col" className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className={cn('divide-y divide-line', loading && data && 'opacity-60')}>
              {!data && !error && (
                <tr><td colSpan={7} className="px-4 py-12 text-center"><Spinner className="mx-auto h-6 w-6 text-navy-800" /></td></tr>
              )}
              {data?.content.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-soft-50 text-navy-700">
                    <History className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-3 font-medium text-ink">{hasFilters ? 'No records match these filters' : 'No vehicles recorded yet'}</p>
                  {hasFilters && <button className="btn btn-ghost mt-2" onClick={clear}>Clear filters</button>}
                </td></tr>
              )}
              {data?.content.map((e) => (
                <tr key={e.id} className="hover:bg-soft-50/50">
                  <td className="px-4 py-3 font-mono text-xs">{e.entryReference}</td>
                  <td className="px-4 py-3"><VehicleCell entry={e} /></td>
                  <td className="px-4 py-3"><VehicleKindBadge company={e.companyVehicle} /></td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDateTime(e.checkInTime)}
                    <span className="block text-xs text-muted">by {e.checkedInBy}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDateTime(e.checkOutTime)}
                    {e.checkedOutBy && <span className="block text-xs text-muted">by {e.checkedOutBy}</span>}
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-3 text-muted" title={e.note ?? undefined}>{e.note ?? '—'}</td>
                  <td className="px-4 py-3"><GateStatusBadge status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && <Pager data={data} noun="records" loading={loading} onPage={(p) => setFilter('page', String(p))} />}
      </div>
    </div>
  )
}
