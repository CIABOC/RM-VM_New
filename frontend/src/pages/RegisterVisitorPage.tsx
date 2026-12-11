import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  History,
  IdCard,
  LayoutDashboard,
  Package,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toApiError } from '../api/client'
import { lookupApi, visitorApi } from '../api/endpoints'
import type { Category, Department, Gender, PersonToMeet, VisitorDetail, VisitorLookup } from '../api/types'
import { IdCardCapture } from '../components/IdCardCapture'
import { Alert, cn, CustodyStatusBadge, DetailItem, SectionTitle, Spinner, VisitorStatusBadge } from '../components/ui'
import { toUpload, type CapturedImage } from '../lib/images'
import { formatDateTime } from '../lib/format'
import {
  decodeNic,
  EMAIL_PATTERN,
  ID_PATTERN,
  NAME_PATTERN,
  normalizeId,
  normalizePhone,
  PHONE_PATTERN,
} from '../lib/validation'

interface FormState {
  identificationNumber: string
  fullName: string
  address: string
  phoneNumber: string
  email: string
  gender: Gender | ''
  categoryId: string
  /** Typed purpose when the category is "Other". */
  categoryOther: string
  /** A department id, OTHER (typed manually) or '' (not given). */
  departmentId: string
  departmentOther: string
  /** A person id, OTHER (typed manually) or '' (not given). */
  personToMeetId: string
  personToMeetOther: string
}

/** Select value meaning "Other – type it manually". */
const OTHER = 'OTHER'

interface ItemRow {
  key: number
  itemName: string
  /** Token issued at reception for this item, typed in manually. */
  tokenNumber: string
  itemDescription: string
  quantity: string
}

type Errors = Record<string, string>

const EMPTY_FORM: FormState = {
  identificationNumber: '',
  fullName: '',
  address: '',
  phoneNumber: '',
  email: '',
  gender: '',
  categoryId: '',
  categoryOther: '',
  departmentId: '',
  departmentOther: '',
  personToMeetId: '',
  personToMeetOther: '',
}

let rowKey = 0
const newRow = (itemName = ''): ItemRow => ({ key: ++rowKey, itemName, tokenNumber: '', itemDescription: '', quantity: '1' })

/** DOM id for a field key such as "custodyItems[0].itemName". */
const fieldId = (key: string) => key.replace(/[[\].]+/g, '-').replace(/-$/, '')

function validate(form: FormState, custodyEnabled: boolean, items: ItemRow[], purposeNeedsDetails: boolean): Errors {
  const e: Errors = {}
  const id = normalizeId(form.identificationNumber)
  if (!id) e.identificationNumber = 'NIC / Passport number is required'
  else if (!ID_PATTERN.test(id)) e.identificationNumber = 'Enter a valid NIC (e.g. 199012345678 or 901234567V) or passport number'

  if (!form.fullName.trim()) e.fullName = 'Visitor full name is required'
  else if (!NAME_PATTERN.test(form.fullName.trim())) e.fullName = 'Use letters, spaces, dots, hyphens and apostrophes only'

  if (!form.address.trim()) e.address = 'Residential address is required'

  const phone = normalizePhone(form.phoneNumber)
  if (!phone) e.phoneNumber = 'Phone number is required'
  else if (!PHONE_PATTERN.test(phone)) e.phoneNumber = 'Enter a valid phone number, e.g. 0771234567 or +94771234567'

  if (form.email.trim() && !EMAIL_PATTERN.test(form.email.trim())) e.email = 'Enter a valid email address'
  if (!form.gender) e.gender = 'Select the gender'
  if (!form.categoryId) e.categoryId = 'Select the purpose of visit'
  else if (purposeNeedsDetails && !form.categoryOther.trim()) e.categoryOther = 'Type the purpose of the visit'
  // Department and person to meet are optional, but "Other" needs the typed value.
  if (form.departmentId === OTHER && !form.departmentOther.trim()) e.departmentOther = 'Type the department name'
  if (form.personToMeetId === OTHER && !form.personToMeetOther.trim()) e.personToMeetOther = 'Type the name of the person to meet'

  if (custodyEnabled) {
    items.forEach((item, i) => {
      if (!item.itemName.trim()) e[`custodyItems[${i}].itemName`] = 'Item / device name is required'
      const qty = Number(item.quantity)
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) e[`custodyItems[${i}].quantity`] = 'Quantity must be 1–99'
    })
  }
  return e
}

export function RegisterVisitorPage() {
  const navigate = useNavigate()
  const idInputRef = useRef<HTMLInputElement>(null)

  // Ready for typing the NIC straight away, without scrolling past the identity card images above it.
  useEffect(() => {
    idInputRef.current?.focus({ preventScroll: true })
  }, [])

  // Reference data, loaded once in parallel.
  const [categories, setCategories] = useState<Category[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [persons, setPersons] = useState<PersonToMeet[]>([])
  /** Quick-add custody item names, maintained by administrators. */
  const [commonItems, setCommonItems] = useState<string[]>([])
  const [lookupsError, setLookupsError] = useState<string | null>(null)
  const [lookupsLoading, setLookupsLoading] = useState(true)

  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [custodyEnabled, setCustodyEnabled] = useState(false)
  const [items, setItems] = useState<ItemRow[]>([newRow()])
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [serverErrors, setServerErrors] = useState<Errors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [registered, setRegistered] = useState<VisitorDetail | null>(null)
  const [idCard, setIdCard] = useState<{ front: CapturedImage | null; back: CapturedImage | null }>({ front: null, back: null })

  // Returning-visitor lookup / NIC decoding
  const [lookup, setLookup] = useState<VisitorLookup | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [autofillNote, setAutofillNote] = useState<string | null>(null)
  const lookedUpId = useRef<string>('')

  useEffect(() => {
    Promise.all([lookupApi.categories(), lookupApi.departments(), lookupApi.personsToMeet()])
      .then(([c, d, p]) => {
        setCategories(c)
        setDepartments(d)
        setPersons(p)
      })
      .catch((err) => setLookupsError(toApiError(err).message))
      .finally(() => setLookupsLoading(false))
    // Suggestions only: the form works without them.
    lookupApi.custodyItems()
      .then((items) => setCommonItems(items.map((i) => i.itemName)))
      .catch(() => setCommonItems([]))
  }, [])

  const personsForDepartment = useMemo(
    () => persons.filter((p) => String(p.departmentId) === form.departmentId),
    [persons, form.departmentId],
  )
  const purposeNeedsDetails = categories.some((c) => String(c.id) === form.categoryId && c.requiresDetails)

  const normalizedId = normalizeId(form.identificationNumber)

  // Look the identification number up shortly after the receptionist stops typing.
  useEffect(() => {
    if (!ID_PATTERN.test(normalizedId) || normalizedId === lookedUpId.current) {
      if (!ID_PATTERN.test(normalizedId)) {
        setLookup(null)
        setAutofillNote(null)
        lookedUpId.current = ''
      }
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLookupLoading(true)
      try {
        const result = await visitorApi.lookup(normalizedId, controller.signal)
        lookedUpId.current = normalizedId
        setLookup(result)
        applyAutofill(normalizedId, result)
      } catch {
        // Lookup is a convenience only; registration still works without it.
      } finally {
        if (!controller.signal.aborted) setLookupLoading(false)
      }
    }, 400)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedId])

  /** Fills only fields that are still empty, so nothing typed by the receptionist is overwritten. */
  function applyAutofill(id: string, result: VisitorLookup) {
    if (result.found && !result.activeVisit) {
      setForm((f) => ({
        ...f,
        fullName: f.fullName || result.fullName || '',
        address: f.address || result.address || '',
        phoneNumber: f.phoneNumber || result.phoneNumber || '',
        email: f.email || result.email || '',
        gender: f.gender || result.gender || '',
      }))
      setAutofillNote(
        `Returning visitor — details from the visit on ${formatDateTime(result.lastVisitTime)} were filled in. Please confirm they are still correct.`,
      )
      return
    }
    if (!result.found) {
      const decoded = decodeNic(id)
      if (decoded) {
        setForm((f) => ({
          ...f,
          gender: f.gender || decoded.gender,
        }))
        setAutofillNote('Gender was filled in from the NIC number.')
        return
      }
    }
    setAutofillNote(null)
  }

  const clientErrors = useMemo(
    () => validate(form, custodyEnabled, items, purposeNeedsDetails),
    [form, custodyEnabled, items, purposeNeedsDetails],
  )
  const visibleError = (key: string) =>
    serverErrors[key] ?? ((submitAttempted || touched[key]) ? clientErrors[key] : undefined)

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => {
      const next = { ...f, [key]: value }
      // A listed person belongs to one department; a typed ("Other") name is kept.
      if (key === 'departmentId' && value !== f.departmentId && f.personToMeetId !== OTHER) next.personToMeetId = ''
      return next
    })
    if (serverErrors[key]) setServerErrors(({ [key]: _removed, ...rest }) => rest)
  }
  const touch = (key: string) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }))

  const updateItem = (index: number, patch: Partial<ItemRow>) =>
    setItems((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))

  const addCommonItem = (name: string) => {
    setItems((rows) => {
      const emptyIndex = rows.findIndex((r) => !r.itemName.trim())
      if (emptyIndex >= 0) return rows.map((r, i) => (i === emptyIndex ? { ...r, itemName: name } : r))
      return [...rows, newRow(name)]
    })
  }

  const activeVisit = lookup?.activeVisit ?? null

  const focusFirstError = (errors: Errors) => {
    const first = Object.keys(errors)[0]
    if (first) window.setTimeout(() => document.getElementById(fieldId(first))?.focus(), 0)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitAttempted(true)
    setSubmitError(null)
    if (Object.keys(clientErrors).length > 0) {
      focusFirstError(clientErrors)
      return
    }
    setSubmitting(true)
    try {
      const result = await visitorApi.register({
        identificationNumber: normalizedId,
        fullName: form.fullName.trim(),
        address: form.address.trim(),
        // Not shown on screen: decoded from a NIC (the backend decodes it too), or kept from a
        // returning passport visitor's earlier record.
        dateOfBirth: decodeNic(normalizedId)?.dateOfBirth
          ?? (lookedUpId.current === normalizedId ? lookup?.dateOfBirth ?? null : null),
        phoneNumber: normalizePhone(form.phoneNumber),
        email: form.email.trim() || null,
        gender: form.gender as Gender,
        categoryId: Number(form.categoryId),
        categoryOther: purposeNeedsDetails ? form.categoryOther.trim() : null,
        departmentId: form.departmentId && form.departmentId !== OTHER ? Number(form.departmentId) : null,
        departmentOther: form.departmentId === OTHER ? form.departmentOther.trim() : null,
        personToMeetId: form.personToMeetId && form.personToMeetId !== OTHER ? Number(form.personToMeetId) : null,
        personToMeetOther: form.personToMeetId === OTHER ? form.personToMeetOther.trim() : null,
        custodyItems: custodyEnabled
          ? items.map((i) => ({
              itemName: i.itemName.trim(),
              itemDescription: i.itemDescription.trim(),
              tokenNumber: i.tokenNumber.trim(),
              quantity: Number(i.quantity),
            }))
          : [],
        idCardFront: toUpload(idCard.front),
        idCardBack: toUpload(idCard.back),
      })
      setRegistered(result)
      window.scrollTo({ top: 0 })
    } catch (err) {
      const apiError = toApiError(err)
      if (Object.keys(apiError.fieldErrors).length > 0) {
        setServerErrors(apiError.fieldErrors)
        focusFirstError(apiError.fieldErrors)
      }
      setSubmitError(apiError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setCustodyEnabled(false)
    setItems([newRow()])
    setIdCard({ front: null, back: null })
    setTouched({})
    setSubmitAttempted(false)
    setServerErrors({})
    setSubmitError(null)
    setLookup(null)
    setAutofillNote(null)
    lookedUpId.current = ''
    setRegistered(null)
    window.setTimeout(() => {
      // The identity card images section sits above this field, so keep the page at the top.
      window.scrollTo({ top: 0 })
      idInputRef.current?.focus({ preventScroll: true })
    }, 0)
  }

  if (registered) {
    return (
      <RegistrationSuccess
        visitor={registered}
        idCard={idCard}
        onNext={resetForm}
        onDashboard={() => navigate('/')}
        onVisitors={() => navigate('/visitors')}
      />
    )
  }

  return (
    <div>
      <PageHeader />

      {lookupsError && (
        <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mb-6" title="Could not load the form options">
          {lookupsError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* ----------------------------------------------------------- identity card images */}
          <section className="card p-6">
            <SectionTitle
              icon={<Camera className="h-4 w-4" />}
              aside={<span className="text-xs font-medium text-muted">Optional</span>}
            >
              Identity Card Images
            </SectionTitle>
            <p className="-mt-2 mb-5 text-sm text-muted">
              Photograph both sides of the NIC / passport with the camera, or upload images from this computer.
            </p>
            <IdCardCapture
              front={idCard.front}
              back={idCard.back}
              onChange={(side, image) => {
                setIdCard((current) => ({ ...current, [side]: image }))
                const key = side === 'front' ? 'idCardFront' : 'idCardBack'
                if (serverErrors[key]) setServerErrors(({ [key]: _removed, ...rest }) => rest)
              }}
              errors={{ front: serverErrors.idCardFront, back: serverErrors.idCardBack }}
            />
          </section>

          {/* ----------------------------------------------------------- visitor information */}
          <section className="card p-6">
            <SectionTitle icon={<IdCard className="h-4 w-4" />}>Visitor Information</SectionTitle>

            <div className="grid gap-x-5 gap-y-5 md:grid-cols-2">
              <Field id="identificationNumber" label="NIC / Passport Number" required error={visibleError('identificationNumber')}
                hint={lookupLoading ? 'Checking previous visits…' : 'Enter first — returning visitors are filled in automatically'}>
                <div className="relative">
                  <input
                    ref={idInputRef}
                    id="identificationNumber"
                    className={cn('input pr-9 font-medium uppercase tracking-wide', visibleError('identificationNumber') && 'input-error')}
                    value={form.identificationNumber}
                    onChange={(e) => update('identificationNumber', e.target.value)}
                    onBlur={() => touch('identificationNumber')}
                    autoComplete="off"
                    maxLength={30}
                    placeholder="e.g. 199012345678"
                  />
                  {lookupLoading && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />}
                </div>
              </Field>

              <Field id="fullName" label="Visitor Full Name" required error={visibleError('fullName')}>
                <input
                  id="fullName"
                  className={cn('input', visibleError('fullName') && 'input-error')}
                  value={form.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  onBlur={() => touch('fullName')}
                  autoComplete="off"
                  maxLength={150}
                />
              </Field>

              {activeVisit && (
                <Alert tone="error" icon={<AlertTriangle className="h-4 w-4" />} className="md:col-span-2"
                  title="This person is already inside the premises">
                  Visitor reference <strong>{activeVisit.visitorReference}</strong>, checked in {formatDateTime(activeVisit.checkInTime)}.
                  They cannot be checked in again until they check out.{' '}
                  <Link to={`/visitors?q=${encodeURIComponent(normalizedId)}`} className="font-semibold underline">
                    View in visitors list
                  </Link>
                </Alert>
              )}
              {!activeVisit && autofillNote && (
                <Alert tone="info" icon={lookup?.found ? <History className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                  className="md:col-span-2">
                  {autofillNote}
                </Alert>
              )}

              <Field id="gender" label="Gender" required error={visibleError('gender')}>
                <div id="gender" role="radiogroup" aria-label="Gender" tabIndex={-1} className="grid grid-cols-2 gap-3">
                  {(['MALE', 'FEMALE'] as const).map((g) => (
                    <label
                      key={g}
                      className={cn(
                        'flex cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-[15px] transition-colors',
                        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500',
                        form.gender === g
                          ? 'border-navy-800 bg-navy-800 font-semibold text-white'
                          : 'border-line bg-white text-ink hover:border-navy-700/40',
                        visibleError('gender') && form.gender !== g && 'border-red-400',
                      )}
                    >
                      <input
                        type="radio"
                        name="gender"
                        value={g}
                        className="sr-only"
                        checked={form.gender === g}
                        onChange={() => update('gender', g)}
                        onBlur={() => touch('gender')}
                      />
                      {g === 'MALE' ? 'Male' : 'Female'}
                    </label>
                  ))}
                </div>
              </Field>

              <Field id="phoneNumber" label="Phone Number" required error={visibleError('phoneNumber')}>
                <input
                  id="phoneNumber"
                  type="tel"
                  inputMode="tel"
                  className={cn('input', visibleError('phoneNumber') && 'input-error')}
                  value={form.phoneNumber}
                  onChange={(e) => update('phoneNumber', e.target.value)}
                  onBlur={() => touch('phoneNumber')}
                  autoComplete="off"
                  maxLength={25}
                  placeholder="e.g. 0771234567"
                />
              </Field>

              <Field id="email" label="Email Address" optional error={visibleError('email')}>
                <input
                  id="email"
                  type="email"
                  className={cn('input', visibleError('email') && 'input-error')}
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  onBlur={() => touch('email')}
                  autoComplete="off"
                  maxLength={150}
                />
              </Field>

              <Field id="address" label="Residential Address" required error={visibleError('address')} className="md:col-span-2">
                <textarea
                  id="address"
                  rows={2}
                  className={cn('input resize-none', visibleError('address') && 'input-error')}
                  value={form.address}
                  onChange={(e) => update('address', e.target.value)}
                  onBlur={() => touch('address')}
                  maxLength={300}
                />
              </Field>
            </div>
          </section>

          {/* ----------------------------------------------------------- visit details */}
          <section className="card p-6">
            <SectionTitle icon={<Briefcase className="h-4 w-4" />}>Visit Details</SectionTitle>
            <div className="grid items-start gap-5 md:grid-cols-3">
              {/* Purpose (required). "Other" asks for the purpose to be typed. */}
              <div className="space-y-2.5">
                <Field id="categoryId" label="Purpose of Visit" required error={visibleError('categoryId')}>
                  <select
                    id="categoryId"
                    className={cn('input', visibleError('categoryId') && 'input-error')}
                    value={form.categoryId}
                    onChange={(e) => update('categoryId', e.target.value)}
                    onBlur={() => touch('categoryId')}
                    disabled={lookupsLoading}
                  >
                    <option value="">Select purpose…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.requiresDetails ? `${c.categoryName} (type manually)` : c.categoryName}</option>
                    ))}
                  </select>
                </Field>
                {purposeNeedsDetails && (
                  <ManualEntry
                    id="categoryOther"
                    label="Specify the purpose"
                    placeholder="Type the purpose of the visit"
                    value={form.categoryOther}
                    onChange={(v) => update('categoryOther', v)}
                    onBlur={() => touch('categoryOther')}
                    error={visibleError('categoryOther')}
                  />
                )}
              </div>

              {/* Department (optional). "Other" asks for the department to be typed. */}
              <div className="space-y-2.5">
                <Field id="departmentId" label="Department to Visit" optional error={visibleError('departmentId')}>
                  <select
                    id="departmentId"
                    className={cn('input', visibleError('departmentId') && 'input-error')}
                    value={form.departmentId}
                    onChange={(e) => update('departmentId', e.target.value)}
                    disabled={lookupsLoading}
                  >
                    <option value="">Not specified</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.departmentName}</option>
                    ))}
                    <option value={OTHER}>Other (type manually)</option>
                  </select>
                </Field>
                {form.departmentId === OTHER && (
                  <ManualEntry
                    id="departmentOther"
                    label="Department name"
                    placeholder="Type the department / division"
                    value={form.departmentOther}
                    onChange={(v) => update('departmentOther', v)}
                    onBlur={() => touch('departmentOther')}
                    error={visibleError('departmentOther')}
                  />
                )}
              </div>

              {/* Person to meet (optional). Listed officers follow the selected department. */}
              <div className="space-y-2.5">
                <Field id="personToMeetId" label="Person to Meet" optional error={visibleError('personToMeetId')}>
                  <select
                    id="personToMeetId"
                    className={cn('input', visibleError('personToMeetId') && 'input-error')}
                    value={form.personToMeetId}
                    onChange={(e) => update('personToMeetId', e.target.value)}
                    disabled={lookupsLoading}
                  >
                    <option value="">Not specified</option>
                    {personsForDepartment.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}{p.designation && p.designation !== p.fullName ? ` — ${p.designation}` : ''}
                      </option>
                    ))}
                    <option value={OTHER}>Other (type manually)</option>
                  </select>
                </Field>
                {form.personToMeetId === OTHER ? (
                  <ManualEntry
                    id="personToMeetOther"
                    label="Name of the person"
                    placeholder="Type the officer's name"
                    value={form.personToMeetOther}
                    onChange={(v) => update('personToMeetOther', v)}
                    onBlur={() => touch('personToMeetOther')}
                    error={visibleError('personToMeetOther')}
                  />
                ) : (
                  !form.departmentId || form.departmentId === OTHER ? (
                    <p className="text-xs text-muted">Select a listed department to choose from its officers, or use “Other”.</p>
                  ) : personsForDepartment.length === 0 ? (
                    <p className="text-xs text-muted">No officers listed for this department — use “Other” to type a name.</p>
                  ) : null
                )}
              </div>
            </div>
          </section>

          {/* ----------------------------------------------------------- device custody */}
          <section className={cn('card p-6', custodyEnabled && 'ring-1 ring-gold-500/40')}>
            <SectionTitle
              icon={<Package className="h-4 w-4" />}
              aside={
                <Toggle
                  id="custodyToggle"
                  checked={custodyEnabled}
                  onChange={setCustodyEnabled}
                  label={custodyEnabled ? 'Collecting items' : 'No items collected'}
                />
              }
            >
              Device Custody
            </SectionTitle>

            {!custodyEnabled ? (
              <p className="text-sm text-muted">
                Turn on if the visitor hands over a phone, laptop or other belongings at reception.
                The visitor cannot be checked out until every item is returned.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="grid gap-4 rounded-lg bg-soft-50 px-4 py-3 sm:grid-cols-3">
                  <DetailItem label="Custody reference">
                    <span className="text-muted">Generated automatically on save</span>
                  </DetailItem>
                  <DetailItem label="Collection date & time">
                    <span className="text-muted">Recorded automatically on save</span>
                  </DetailItem>
                  <DetailItem label="Custody status">
                    <CustodyStatusBadge status="PENDING_RELEASE" />
                  </DetailItem>
                </div>

                {commonItems.length > 0 && <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs font-medium text-muted">Quick add:</span>
                  {commonItems.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => addCommonItem(name)}
                      className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-navy-800 transition-colors hover:border-gold-500 hover:bg-gold-50"
                    >
                      + {name}
                    </button>
                  ))}
                </div>}

                <div className="space-y-3">
                  {items.map((item, i) => (
                    <div key={item.key} className="grid items-start gap-3 rounded-lg border border-line p-3 md:grid-cols-[1.2fr_150px_1.5fr_84px_40px]">
                      <Field id={`custodyItems-${i}-itemName`} label={`Item / Device Name ${items.length > 1 ? i + 1 : ''}`} required
                        error={visibleError(`custodyItems[${i}].itemName`)} compact>
                        <input
                          id={`custodyItems-${i}-itemName`}
                          className={cn('input', visibleError(`custodyItems[${i}].itemName`) && 'input-error')}
                          value={item.itemName}
                          onChange={(e) => updateItem(i, { itemName: e.target.value })}
                          onBlur={() => touch(`custodyItems[${i}].itemName`)}
                          list="common-items"
                          maxLength={100}
                        />
                      </Field>
                      <Field id={`custodyItems-${i}-tokenNumber`} label="Token No." optional
                        error={visibleError(`custodyItems[${i}].tokenNumber`)} compact>
                        <input
                          id={`custodyItems-${i}-tokenNumber`}
                          className={cn('input font-medium tabular-nums', visibleError(`custodyItems[${i}].tokenNumber`) && 'input-error')}
                          value={item.tokenNumber}
                          onChange={(e) => updateItem(i, { tokenNumber: e.target.value })}
                          autoComplete="off"
                          placeholder="e.g. 17"
                          maxLength={20}
                        />
                      </Field>
                      <Field id={`custodyItems-${i}-itemDescription`} label="Description" optional compact>
                        <input
                          id={`custodyItems-${i}-itemDescription`}
                          className="input"
                          value={item.itemDescription}
                          onChange={(e) => updateItem(i, { itemDescription: e.target.value })}
                          placeholder="Brand, model, colour, serial…"
                          maxLength={300}
                        />
                      </Field>
                      <Field id={`custodyItems-${i}-quantity`} label="Qty" required error={visibleError(`custodyItems[${i}].quantity`)} compact>
                        <input
                          id={`custodyItems-${i}-quantity`}
                          type="number"
                          min={1}
                          max={99}
                          className={cn('input', visibleError(`custodyItems[${i}].quantity`) && 'input-error')}
                          value={item.quantity}
                          onChange={(e) => updateItem(i, { quantity: e.target.value })}
                          onBlur={() => touch(`custodyItems[${i}].quantity`)}
                        />
                      </Field>
                      <button
                        type="button"
                        onClick={() => setItems((rows) => (rows.length > 1 ? rows.filter((_, idx) => idx !== i) : [newRow()]))}
                        className="mt-7 flex h-[42px] items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-700"
                        aria-label={`Remove item ${i + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <datalist id="common-items">
                    {commonItems.map((name) => <option key={name} value={name} />)}
                  </datalist>
                </div>

                <button type="button" className="btn btn-ghost px-3" onClick={() => setItems((rows) => [...rows, newRow()])}
                  disabled={items.length >= 20}>
                  <Plus className="h-4 w-4" /> Add another item
                </button>
              </div>
            )}
          </section>
        </div>

        {/* ----------------------------------------------------------- action panel */}
        <aside className="xl:sticky xl:top-[100px] xl:self-start">
          <div className="card overflow-hidden">
            <div className="bg-navy-800 px-5 py-4 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-400">Check-in</p>
              <p className="mt-1 text-sm text-white/80">Recorded automatically by the system when you check the visitor in.</p>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted"><Clock className="h-4 w-4" /> Initial status</span>
                <VisitorStatusBadge status="INSIDE" />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted"><Package className="h-4 w-4" /> Custody items</span>
                <span className="font-medium text-ink">{custodyEnabled ? items.length : 'None'}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted"><IdCard className="h-4 w-4" /> ID card images</span>
                <span className="font-medium text-ink">{Number(!!idCard.front) + Number(!!idCard.back)} / 2</span>
              </div>

              {submitError && (
                <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{submitError}</Alert>
              )}

              <button type="submit" className="btn btn-primary w-full py-3 text-[15px]" disabled={submitting || !!activeVisit}>
                {submitting ? <Spinner /> : <UserPlus className="h-4 w-4" />}
                {submitting ? 'Checking in…' : 'Check In Visitor'}
              </button>
              <button type="button" className="btn btn-secondary w-full" onClick={resetForm} disabled={submitting}>
                <RotateCcw className="h-4 w-4" /> Clear form
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  )
}

// ------------------------------------------------------------------ pieces

function PageHeader() {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-navy-800">
          <ArrowLeft className="h-4 w-4" /> Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy-900">Visitor Check-In</h1>
        <p className="mt-1 text-sm text-muted">Fields marked <span className="text-red-600">*</span> are required.</p>
      </div>
    </div>
  )
}

function Field({ id, label, required, optional, error, hint, className, compact, children }: {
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
function ManualEntry({ id, label, placeholder, value, onChange, onBlur, error }: {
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

function Toggle({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-3">
      <span className="text-sm font-medium text-ink">{label}</span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-gold-500' : 'bg-slate-300',
        )}
      >
        <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
      </button>
    </label>
  )
}

function RegistrationSuccess({ visitor, idCard, onNext, onDashboard, onVisitors }: {
  visitor: VisitorDetail
  idCard: { front: CapturedImage | null; back: CapturedImage | null }
  onNext: () => void
  onDashboard: () => void
  onVisitors: () => void
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="card overflow-hidden">
        <div className="flex flex-col items-center bg-navy-800 px-8 py-8 text-center text-white">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 ring-2 ring-emerald-400/60">
            <CheckCircle2 className="h-8 w-8 text-emerald-300" />
          </span>
          <h1 className="mt-4 text-xl font-semibold">Visitor checked in successfully</h1>
          <p className="mt-1 text-sm text-white/70">Checked in at {formatDateTime(visitor.checkInTime)}</p>
          <div className="mt-5 rounded-lg border border-gold-500/40 bg-navy-900/60 px-6 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-400">Visitor reference</p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-wider">{visitor.visitorReference}</p>
          </div>
        </div>

        <div className="p-6">
          <dl className="grid gap-5 sm:grid-cols-3">
            <DetailItem label="Visitor">{visitor.fullName}</DetailItem>
            <DetailItem label="NIC / Passport">{visitor.identificationNumber}</DetailItem>
            <DetailItem label="Status"><VisitorStatusBadge status={visitor.status} /></DetailItem>
            <DetailItem label="Purpose">{visitor.purpose}</DetailItem>
            <DetailItem label="Department">{visitor.departmentName ?? '—'}</DetailItem>
            <DetailItem label="Person to meet">{visitor.personToMeetName ?? '—'}</DetailItem>
            <DetailItem label="Phone">{visitor.phoneNumber}</DetailItem>
            <DetailItem label="Checked in by">{visitor.checkedInBy}</DetailItem>
          </dl>

          {(visitor.idCardFront || visitor.idCardBack) && (
            <div className="mt-6">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-900">
                <IdCard className="h-4 w-4 text-gold-600" /> Identity card images saved
              </h2>
              <div className="flex gap-3">
                {([['Front', visitor.idCardFront, idCard.front], ['Back', visitor.idCardBack, idCard.back]] as const).map(
                  ([label, saved, preview]) =>
                    saved && preview ? (
                      <figure key={label} className="w-44">
                        <img src={preview.dataUrl} alt={`Identity card ${label.toLowerCase()}`}
                          className="aspect-[1.586] w-full rounded-md border border-line bg-navy-950 object-contain" />
                        <figcaption className="mt-1 text-xs text-muted">{label}</figcaption>
                      </figure>
                    ) : null,
                )}
              </div>
            </div>
          )}

          {visitor.custodyItems.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Package className="h-4 w-4 text-gold-600" /> Items taken into custody
              </h2>
              <div className="overflow-hidden rounded-lg border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-page text-left text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-2 font-medium">Custody ref.</th>
                      <th className="px-4 py-2 font-medium">Item</th>
                      <th className="px-4 py-2 font-medium">Token no.</th>
                      <th className="px-4 py-2 font-medium">Qty</th>
                      <th className="px-4 py-2 font-medium">Collected</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visitor.custodyItems.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-navy-800">{c.custodyReference}</td>
                        <td className="px-4 py-2.5">
                          {c.itemName}
                          {c.itemDescription && <span className="block text-xs text-muted">{c.itemDescription}</span>}
                        </td>
                        <td className="px-4 py-2.5 font-semibold tabular-nums">{c.tokenNumber ?? '—'}</td>
                        <td className="px-4 py-2.5 tabular-nums">{c.quantity}</td>
                        <td className="px-4 py-2.5 text-muted">{formatDateTime(c.collectionTime)}</td>
                        <td className="px-4 py-2.5"><CustodyStatusBadge status={c.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-3 border-t border-line bg-page/60 px-6 py-5">
          <button className="btn btn-primary px-6" onClick={onNext} autoFocus>
            <UserPlus className="h-4 w-4" /> Check In Next Visitor
          </button>
          <button className="btn btn-secondary" onClick={onDashboard}>
            <LayoutDashboard className="h-4 w-4" /> Back to Dashboard
          </button>
          <button className="btn btn-ghost" onClick={onVisitors}>
            <Users className="h-4 w-4" /> View Visitors
          </button>
        </div>
      </div>
    </div>
  )
}
