import { AlertCircle, Info, Save } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { toApiError } from '../api/client'
import { lookupApi, visitorApi } from '../api/endpoints'
import type { Category, Department, PersonToMeet, VisitorDetail } from '../api/types'
import { OTHER, toDetailsPayload, validateVisitorDetails, type FormErrors, type VisitorDetailsForm } from '../lib/visitorForm'
import { Field, ManualEntry } from './FormFields'
import { useToast } from './Toast'
import { Alert, cn, Modal, Spinner } from './ui'

/** The form as it stands for the saved record. */
function formFrom(v: VisitorDetail): VisitorDetailsForm {
  return {
    identificationNumber: v.identificationNumber,
    fullName: v.fullName,
    address: v.address,
    phoneNumber: v.phoneNumber,
    email: v.email ?? '',
    gender: v.gender,
    categoryId: String(v.categoryId),
    // "Other" purposes show the typed text; listed ones show the category name.
    categoryOther: v.purpose !== v.categoryName ? v.purpose : '',
    departmentId: v.departmentId !== null ? String(v.departmentId) : v.departmentName ? OTHER : '',
    departmentOther: v.departmentId === null ? v.departmentName ?? '' : '',
    personToMeetId: v.personToMeetId !== null ? String(v.personToMeetId) : v.personToMeetName ? OTHER : '',
    personToMeetOther: v.personToMeetId === null ? v.personToMeetName ?? '' : '',
  }
}

/**
 * Corrects a visit's personal and visit details. Reference number, check-in / check-out times,
 * status, custody items and identity card images are not editable. The backend records the
 * change (which fields, by whom) in the audit log.
 */
export function EditVisitorDialog({ visitor, onClose, onSaved }: {
  visitor: VisitorDetail | null
  onClose: () => void
  onSaved: (updated: VisitorDetail) => void
}) {
  const { notify } = useToast()
  const [categories, setCategories] = useState<Category[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [persons, setPersons] = useState<PersonToMeet[]>([])
  const [lookupsLoading, setLookupsLoading] = useState(true)
  const [lookupsError, setLookupsError] = useState<string | null>(null)

  const [form, setForm] = useState<VisitorDetailsForm | null>(null)
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [serverErrors, setServerErrors] = useState<FormErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(visitor ? formFrom(visitor) : null)
    setSubmitAttempted(false)
    setTouched({})
    setServerErrors({})
    setError(null)
    setSaving(false)
  }, [visitor])

  // Reference data, loaded when the dialog opens.
  useEffect(() => {
    if (!visitor) return
    setLookupsLoading(true)
    setLookupsError(null)
    Promise.all([lookupApi.categories(), lookupApi.departments(), lookupApi.personsToMeet()])
      .then(([c, d, p]) => {
        setCategories(c)
        setDepartments(d)
        setPersons(p)
      })
      .catch((err) => setLookupsError(toApiError(err).message))
      .finally(() => setLookupsLoading(false))
  }, [visitor])

  const personsForDepartment = useMemo(
    () => persons.filter((p) => form && String(p.departmentId) === form.departmentId),
    [persons, form],
  )

  // Stable identity: Modal re-runs its focus handling whenever onClose changes.
  const close = useCallback(() => {
    if (!saving) onClose()
  }, [saving, onClose])

  if (!visitor || !form) return null

  // A purpose, department or person deactivated since the visit is still offered for this record.
  const currentCategoryId = String(visitor.categoryId)
  const categoryListed = categories.some((c) => String(c.id) === currentCategoryId)
  const currentDepartmentId = visitor.departmentId !== null ? String(visitor.departmentId) : null
  const departmentListed = currentDepartmentId === null || departments.some((d) => String(d.id) === currentDepartmentId)
  const currentPersonId = visitor.personToMeetId !== null ? String(visitor.personToMeetId) : null
  const personListed = currentPersonId === null || persons.some((p) => String(p.id) === currentPersonId)

  const selectedCategory = categories.find((c) => String(c.id) === form.categoryId)
  const purposeNeedsDetails = selectedCategory
    ? selectedCategory.requiresDetails
    : form.categoryId === currentCategoryId && visitor.purpose !== visitor.categoryName

  const clientErrors = validateVisitorDetails(form, purposeNeedsDetails)
  const visibleError = (key: string) =>
    serverErrors[key] ?? ((submitAttempted || touched[key]) ? clientErrors[key] : undefined)

  const update = <K extends keyof VisitorDetailsForm>(key: K, value: VisitorDetailsForm[K]) => {
    setForm((f) => {
      if (!f) return f
      const next = { ...f, [key]: value }
      // A listed person belongs to one department; a typed ("Other") name is kept.
      if (key === 'departmentId' && value !== f.departmentId && f.personToMeetId !== OTHER) next.personToMeetId = ''
      return next
    })
    if (serverErrors[key]) setServerErrors(({ [key]: _removed, ...rest }) => rest)
  }
  const touch = (key: string) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }))

  const focusFirstError = (errors: FormErrors) => {
    const first = Object.keys(errors)[0]
    if (first) window.setTimeout(() => document.getElementById(`edit-${first}`)?.focus(), 0)
  }

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    setSubmitAttempted(true)
    setError(null)
    if (Object.keys(clientErrors).length > 0) {
      focusFirstError(clientErrors)
      return
    }
    setSaving(true)
    try {
      const updated = await visitorApi.update(visitor.id, toDetailsPayload(form, purposeNeedsDetails))
      notify(`Details of ${updated.fullName} (${updated.visitorReference}) updated.`)
      onSaved(updated)
    } catch (err) {
      const apiError = toApiError(err)
      if (Object.keys(apiError.fieldErrors).length > 0) {
        setServerErrors(apiError.fieldErrors)
        focusFirstError(apiError.fieldErrors)
      }
      setError(apiError.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={close}
      size="lg"
      labelledBy="edit-visitor-title"
      title={<>Edit visitor details <span className="ml-1 font-mono text-sm font-normal text-muted">{visitor.visitorReference}</span></>}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={close} disabled={saving}>Cancel</button>
          <button type="submit" form="edit-visitor-form" className="btn btn-primary" disabled={saving || lookupsLoading}>
            {saving ? <Spinner /> : <Save className="h-4 w-4" />} {saving ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="edit-visitor-form" onSubmit={submit} noValidate className="space-y-6">
        <Alert tone="info" icon={<Info className="h-4 w-4" />}>
          Check-in and check-out times, custody items and identity card images cannot be changed here.
          The change is recorded in the audit log with your name.
        </Alert>
        {lookupsError && (
          <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} title="Could not load the form options">{lookupsError}</Alert>
        )}

        <section>
          <h3 className="mb-3 text-sm font-semibold text-navy-900">Personal information</h3>
          <div className="grid gap-x-5 gap-y-4 md:grid-cols-2">
            <Field id="edit-fullName" label="Visitor Full Name" required error={visibleError('fullName')}>
              <input id="edit-fullName" className={cn('input', visibleError('fullName') && 'input-error')}
                value={form.fullName} onChange={(e) => update('fullName', e.target.value)} onBlur={() => touch('fullName')}
                autoComplete="off" maxLength={150} data-autofocus />
            </Field>

            <Field id="edit-identificationNumber" label="NIC / Passport Number" required error={visibleError('identificationNumber')}>
              <input id="edit-identificationNumber"
                className={cn('input font-medium uppercase tracking-wide', visibleError('identificationNumber') && 'input-error')}
                value={form.identificationNumber} onChange={(e) => update('identificationNumber', e.target.value)}
                onBlur={() => touch('identificationNumber')} autoComplete="off" maxLength={30} />
            </Field>

            <Field id="edit-gender" label="Gender" required error={visibleError('gender')}>
              <div id="edit-gender" role="radiogroup" aria-label="Gender" tabIndex={-1} className="grid grid-cols-2 gap-3">
                {(['MALE', 'FEMALE'] as const).map((g) => (
                  <label key={g} className={cn(
                    'flex cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-[15px] transition-colors',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500',
                    form.gender === g
                      ? 'border-navy-800 bg-navy-800 font-semibold text-white'
                      : 'border-line bg-white text-ink hover:border-navy-700/40',
                  )}>
                    <input type="radio" name="edit-gender" value={g} className="sr-only"
                      checked={form.gender === g} onChange={() => update('gender', g)} />
                    {g === 'MALE' ? 'Male' : 'Female'}
                  </label>
                ))}
              </div>
            </Field>

            <Field id="edit-phoneNumber" label="Phone Number" required error={visibleError('phoneNumber')}>
              <input id="edit-phoneNumber" type="tel" inputMode="tel"
                className={cn('input', visibleError('phoneNumber') && 'input-error')}
                value={form.phoneNumber} onChange={(e) => update('phoneNumber', e.target.value)}
                onBlur={() => touch('phoneNumber')} autoComplete="off" maxLength={25} />
            </Field>

            <Field id="edit-email" label="Email Address" optional error={visibleError('email')} className="md:col-span-2">
              <input id="edit-email" type="email" className={cn('input', visibleError('email') && 'input-error')}
                value={form.email} onChange={(e) => update('email', e.target.value)} onBlur={() => touch('email')}
                autoComplete="off" maxLength={150} />
            </Field>

            <Field id="edit-address" label="Residential Address" required error={visibleError('address')} className="md:col-span-2">
              <textarea id="edit-address" rows={2} className={cn('input resize-none', visibleError('address') && 'input-error')}
                value={form.address} onChange={(e) => update('address', e.target.value)} onBlur={() => touch('address')}
                maxLength={300} />
            </Field>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-navy-900">Visit</h3>
          <div className="grid items-start gap-x-5 gap-y-4 md:grid-cols-2">
            <div className="space-y-2.5 md:col-span-2">
              <Field id="edit-categoryId" label="Purpose of Visit" required error={visibleError('categoryId')}>
                <select id="edit-categoryId" className={cn('input', visibleError('categoryId') && 'input-error')}
                  value={form.categoryId} onChange={(e) => update('categoryId', e.target.value)}
                  onBlur={() => touch('categoryId')} disabled={lookupsLoading}>
                  <option value="">Select purpose…</option>
                  {!categoryListed && <option value={currentCategoryId}>{visitor.categoryName} (no longer listed)</option>}
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.requiresDetails ? `${c.categoryName} (type manually)` : c.categoryName}</option>
                  ))}
                </select>
              </Field>
              {purposeNeedsDetails && (
                <ManualEntry id="edit-categoryOther" label="Specify the purpose" placeholder="Type the purpose of the visit"
                  value={form.categoryOther} onChange={(v) => update('categoryOther', v)}
                  onBlur={() => touch('categoryOther')} error={visibleError('categoryOther')} />
              )}
            </div>

            <div className="space-y-2.5">
              <Field id="edit-departmentId" label="Department to Visit" optional error={visibleError('departmentId')}>
                <select id="edit-departmentId" className={cn('input', visibleError('departmentId') && 'input-error')}
                  value={form.departmentId} onChange={(e) => update('departmentId', e.target.value)} disabled={lookupsLoading}>
                  <option value="">Not specified</option>
                  {!departmentListed && currentDepartmentId && (
                    <option value={currentDepartmentId}>{visitor.departmentName} (no longer listed)</option>
                  )}
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.departmentName}</option>)}
                  <option value={OTHER}>Other (type manually)</option>
                </select>
              </Field>
              {form.departmentId === OTHER && (
                <ManualEntry id="edit-departmentOther" label="Department name" placeholder="Type the department / division"
                  value={form.departmentOther} onChange={(v) => update('departmentOther', v)}
                  onBlur={() => touch('departmentOther')} error={visibleError('departmentOther')} />
              )}
            </div>

            <div className="space-y-2.5">
              <Field id="edit-personToMeetId" label="Person to Meet" optional error={visibleError('personToMeetId')}>
                <select id="edit-personToMeetId" className={cn('input', visibleError('personToMeetId') && 'input-error')}
                  value={form.personToMeetId} onChange={(e) => update('personToMeetId', e.target.value)} disabled={lookupsLoading}>
                  <option value="">Not specified</option>
                  {!personListed && currentPersonId && form.departmentId === currentDepartmentId && (
                    <option value={currentPersonId}>{visitor.personToMeetName} (no longer listed)</option>
                  )}
                  {personsForDepartment.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}{p.designation && p.designation !== p.fullName ? ` — ${p.designation}` : ''}
                    </option>
                  ))}
                  <option value={OTHER}>Other (type manually)</option>
                </select>
              </Field>
              {form.personToMeetId === OTHER ? (
                <ManualEntry id="edit-personToMeetOther" label="Name of the person" placeholder="Type the officer's name"
                  value={form.personToMeetOther} onChange={(v) => update('personToMeetOther', v)}
                  onBlur={() => touch('personToMeetOther')} error={visibleError('personToMeetOther')} />
              ) : !form.departmentId || form.departmentId === OTHER ? (
                <p className="text-xs text-muted">Select a listed department to choose from its officers, or use “Other”.</p>
              ) : null}
            </div>
          </div>
        </section>

        {error && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{error}</Alert>}
      </form>
    </Modal>
  )
}
