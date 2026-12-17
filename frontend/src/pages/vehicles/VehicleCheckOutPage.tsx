import { AlertCircle, CarFront, LogIn, LogOut } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toApiError } from '../../api/client'
import { vehicleApi } from '../../api/endpoints'
import type { GateEntry } from '../../api/types'
import { useToast } from '../../components/Toast'
import { Alert, Modal, Spinner } from '../../components/ui'
import { VehicleCell, VehicleKindBadge } from '../../components/vehicles/GateBadges'
import { formatDateTime, formatTime } from '../../lib/format'
import { plateKey } from '../../lib/numberPlates'
import { SearchBox } from '../admin/adminUi'

/** A vehicle leaves through the gate: pick it from the vehicles inside and confirm. */
export function VehicleCheckOutPage() {
  const { notify } = useToast()
  const [inside, setInside] = useState<GateEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [confirming, setConfirming] = useState<GateEntry | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      setInside(await vehicleApi.inside())
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase()
    if (!inside || !text) return inside ?? []
    const key = plateKey(text)
    return inside.filter((e) =>
      (key && plateKey(e.registrationNumber).includes(key)) ||
      [e.entryReference, e.description ?? '', e.note ?? ''].some((field) => field.toLowerCase().includes(text)))
  }, [inside, query])

  const closeConfirm = useCallback(() => {
    if (!saving) setConfirming(null)
  }, [saving])

  const checkOut = async () => {
    if (!confirming) return
    setSaving(true)
    try {
      const entry = await vehicleApi.checkOut(confirming.id)
      notify(`${entry.registrationNumber} checked out at ${formatTime(entry.checkOutTime)}.`)
      setInside((list) => list?.filter((e) => e.id !== entry.id) ?? null)
    } catch (err) {
      notify(toApiError(err).message, 'error')
      void load()
    } finally {
      setSaving(false)
      setConfirming(null)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Vehicle Check Out</h1>
          <p className="mt-1 text-sm text-muted">Record a vehicle going out through the gate. Choose it from the vehicles inside.</p>
        </div>
        <Link to="/vehicles/check-in" className="btn btn-secondary"><LogIn className="h-4 w-4" /> Check in a vehicle</Link>
      </div>

      {error && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4" title="Could not load the vehicles inside">{error}</Alert>}

      <section className="card overflow-hidden" aria-labelledby="inside-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 id="inside-title" className="text-sm font-semibold text-navy-900">
            Vehicles inside {inside && <span className="font-normal text-muted">({inside.length})</span>}
          </h2>
          <SearchBox value={query} onChange={setQuery} placeholder="Search number plate or note…" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line bg-page/70 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th scope="col" className="px-5 py-3">Vehicle</th>
                <th scope="col" className="px-5 py-3">Type</th>
                <th scope="col" className="px-5 py-3">Checked in</th>
                <th scope="col" className="px-5 py-3">Note</th>
                <th scope="col" className="px-5 py-3 text-right"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!inside && !error && (
                <tr><td colSpan={5} className="px-5 py-12 text-center"><Spinner className="mx-auto h-6 w-6 text-navy-800" /></td></tr>
              )}
              {inside && visible.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-12 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-soft-50 text-navy-700">
                    <CarFront className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-3 font-medium text-ink">
                    {inside.length === 0 ? 'No vehicles are inside at the moment.' : 'No vehicles match the search.'}
                  </p>
                </td></tr>
              )}
              {visible.map((e) => (
                <tr key={e.id} className="hover:bg-soft-50/50">
                  <td className="px-5 py-3"><VehicleCell entry={e} /></td>
                  <td className="px-5 py-3"><VehicleKindBadge company={e.companyVehicle} /></td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {formatDateTime(e.checkInTime)}
                    <span className="block text-xs text-muted">by {e.checkedInBy}</span>
                  </td>
                  <td className="max-w-[240px] truncate px-5 py-3 text-muted" title={e.note ?? undefined}>{e.note ?? '—'}</td>
                  <td className="px-5 py-2 text-right">
                    <button type="button" className="btn btn-primary px-3 py-1.5" onClick={() => setConfirming(e)}
                      aria-label={`Check out ${e.registrationNumber}`}>
                      <LogOut className="h-4 w-4" /> Check out
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={confirming !== null}
        onClose={closeConfirm}
        labelledBy="confirm-checkout-title"
        title="Check out vehicle"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={closeConfirm} disabled={saving}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={checkOut} disabled={saving} data-autofocus>
              {saving && <Spinner />} Check out
            </button>
          </>
        }
      >
        {confirming && (
          <p className="text-sm text-ink">
            Record <span className="font-mono font-semibold">{confirming.registrationNumber}</span>
            {confirming.description ? ` (${confirming.description})` : ''} going out through the gate now? It came in at{' '}
            {formatDateTime(confirming.checkInTime)}.
          </p>
        )}
      </Modal>
    </div>
  )
}
