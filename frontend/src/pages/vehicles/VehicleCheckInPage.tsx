import { AlertCircle, ArrowRight, Building2, Car, LogIn } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toApiError } from '../../api/client'
import { vehicleApi } from '../../api/endpoints'
import type { CompanyVehicle, GateEntry } from '../../api/types'
import { useToast } from '../../components/Toast'
import { Alert, cn, Spinner } from '../../components/ui'
import { VehicleCell, VehicleKindBadge } from '../../components/vehicles/GateBadges'
import { formatTime } from '../../lib/format'
import { normalizePlate, plateError } from '../../lib/numberPlates'
import { FormField } from '../admin/adminUi'

type Kind = 'company' | 'other'
type Errors = Record<string, string>

/**
 * A vehicle comes in through the gate. Company vehicles are chosen from the list kept by
 * administrators; any other vehicle is recorded by its number plate. The time and the officer are
 * recorded by the server.
 */
export function VehicleCheckInPage() {
  const { notify } = useToast()
  const [companyVehicles, setCompanyVehicles] = useState<CompanyVehicle[] | null>(null)
  const [inside, setInside] = useState<GateEntry[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [kind, setKind] = useState<Kind>('company')
  const [companyVehicleId, setCompanyVehicleId] = useState('')
  const [plate, setPlate] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const firstField = useRef<HTMLSelectElement & HTMLInputElement>(null)

  const loadInside = useCallback(() => {
    vehicleApi.inside().then(setInside, () => setInside([]))
  }, [])

  useEffect(() => {
    vehicleApi.companyVehicles().then(
      (list) => {
        setCompanyVehicles(list)
        if (list.length === 0) setKind('other')
      },
      (err) => setLoadError(toApiError(err).message),
    )
    loadInside()
  }, [loadInside])

  // Company vehicles already inside cannot be checked in again, so they are not offered.
  const insideIds = new Set(inside?.filter((e) => e.companyVehicleId).map((e) => e.companyVehicleId))
  const available = companyVehicles?.filter((v) => !insideIds.has(v.id)) ?? []

  const chooseKind = (next: Kind) => {
    setKind(next)
    setErrors({})
    setFormError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const v: Errors = {}
    if (kind === 'company' && !companyVehicleId) v.companyVehicleId = 'Select the company vehicle'
    if (kind === 'other') {
      const problem = plateError(plate)
      if (problem) v.registrationNumber = problem
    }
    if (note.trim().length > 300) v.note = 'At most 300 characters'
    setErrors(v)
    if (Object.keys(v).length > 0) return

    setSaving(true)
    setFormError(null)
    try {
      const entry = await vehicleApi.checkIn({
        companyVehicleId: kind === 'company' ? Number(companyVehicleId) : null,
        registrationNumber: kind === 'other' ? normalizePlate(plate) : null,
        note: note.trim() || null,
      })
      notify(`${entry.registrationNumber} checked in at ${formatTime(entry.checkInTime)}.`)
      setCompanyVehicleId('')
      setPlate('')
      setNote('')
      loadInside()
      firstField.current?.focus()
    } catch (err) {
      const apiError = toApiError(err)
      setErrors(apiError.fieldErrors)
      setFormError(Object.keys(apiError.fieldErrors).length > 0 ? null : apiError.message)
      if (apiError.code === 'VEHICLE_ALREADY_INSIDE') loadInside()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Vehicle Check In</h1>
          <p className="mt-1 text-sm text-muted">Record a vehicle coming in through the gate. The time and your name are recorded automatically.</p>
        </div>

        {loadError && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">{loadError}</Alert>}

        <form onSubmit={submit} noValidate className="card space-y-5 p-6">
          {formError && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{formError}</Alert>}

          <fieldset>
            <legend className="label">Vehicle</legend>
            <div className="grid grid-cols-2 gap-2">
              {([['company', 'Company vehicle', Building2], ['other', 'Other vehicle', Car]] as const).map(([value, label, Icon]) => (
                <label key={value} className={cn(
                  'flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold-500',
                  kind === value ? 'border-navy-800 bg-navy-800 text-white' : 'border-line bg-white text-ink hover:bg-soft-50',
                )}>
                  <input type="radio" name="vehicle-kind" value={value} className="sr-only" checked={kind === value}
                    onChange={() => chooseKind(value)} />
                  <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                </label>
              ))}
            </div>
          </fieldset>

          {kind === 'company' ? (
            <FormField id="gate-company" label="Company vehicle" required error={errors.companyVehicleId}
              hint={companyVehicles && companyVehicles.length === 0 ? 'The list is empty. Ask an administrator to add the company vehicles.' : undefined}>
              <select id="gate-company" ref={firstField} className={cn('input', errors.companyVehicleId && 'input-error')}
                value={companyVehicleId} disabled={!companyVehicles} autoFocus
                onChange={(e) => { setCompanyVehicleId(e.target.value); setErrors({}) }}>
                <option value="">{companyVehicles ? 'Select a vehicle…' : 'Loading…'}</option>
                {available.map((v) => (
                  <option key={v.id} value={v.id}>{v.registrationNumber}{v.description ? ` — ${v.description}` : ''}</option>
                ))}
              </select>
            </FormField>
          ) : (
            <FormField id="gate-plate" label="Number plate" required error={errors.registrationNumber} hint="e.g. WP CAB-1234">
              <input id="gate-plate" ref={firstField} className={cn('input font-mono uppercase', errors.registrationNumber && 'input-error')}
                value={plate} maxLength={20} autoComplete="off" spellCheck={false} autoFocus
                onChange={(e) => { setPlate(e.target.value); setErrors({}) }} />
            </FormField>
          )}

          <FormField id="gate-note" label="Note" error={errors.note} hint="Optional — e.g. driver's name or reason">
            <input id="gate-note" className={cn('input', errors.note && 'input-error')} value={note} maxLength={300}
              onChange={(e) => setNote(e.target.value)} />
          </FormField>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary px-6" disabled={saving}>
              {saving ? <Spinner /> : <LogIn className="h-4 w-4" />} Check in
            </button>
          </div>
        </form>
      </div>

      <aside className="card self-start overflow-hidden" aria-labelledby="inside-heading">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 id="inside-heading" className="text-sm font-semibold text-navy-900">
            Inside now {inside && <span className="font-normal text-muted">({inside.length})</span>}
          </h2>
          <Link to="/vehicles/check-out" className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline">
            Check out <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {!inside ? (
          <div className="px-5 py-6"><Spinner className="h-4 w-4 text-muted" /></div>
        ) : inside.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No vehicles inside.</p>
        ) : (
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
            {inside.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <span className="min-w-0"><VehicleCell entry={e} /></span>
                <span className="shrink-0 text-right">
                  <VehicleKindBadge company={e.companyVehicle} />
                  <span className="mt-0.5 block text-xs text-muted">{formatTime(e.checkInTime)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}
