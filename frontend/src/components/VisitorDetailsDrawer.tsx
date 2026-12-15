import { AlertTriangle, Eye, IdCard, LogOut, Package, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { toApiError } from '../api/client'
import { custodyApi, visitorApi } from '../api/endpoints'
import type { Custody, IdCardSide, VisitorCustodyStatus, VisitorDetail } from '../api/types'
import { formatDateTime, genderLabel } from '../lib/format'
import { CustodyItemList } from './CustodyItemList'
import { EditVisitorDialog } from './EditVisitorDialog'
import { useToast } from './Toast'
import { Alert, CustodyStatusBadge, DetailItem, Modal, Spinner, VisitorStatusBadge } from './ui'

function deriveCustodyStatus(items: Custody[]): VisitorCustodyStatus {
  if (items.length === 0) return 'NOT_REQUIRED'
  return items.some((i) => i.status === 'PENDING_RELEASE') ? 'PENDING_RELEASE' : 'RELEASED'
}

/** Full, unmasked visitor record (access is audited by the backend). */
export function VisitorDetailsDrawer({ visitorId, readOnly = false, canEdit = true, onClose, onCheckout, onDelete, onChanged }: {
  visitorId: number | null
  /** View-only (administrators): no checkout, custody release or new custody items. */
  readOnly?: boolean
  /** Offers "Edit details" to correct personal and visit details (receptionists and administrators). */
  canEdit?: boolean
  /** Administrators only: offers "Delete record" in the footer. */
  onDelete?: (visitor: VisitorDetail) => void
  onClose: () => void
  onCheckout: (visitor: VisitorDetail) => void
  onChanged: () => void
}) {
  const [visitor, setVisitor] = useState<VisitorDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<VisitorDetail | null>(null)
  const closeEditor = useCallback(() => setEditing(null), [])

  const load = useCallback(async (id: number) => {
    setError(null)
    try {
      setVisitor(await visitorApi.get(id))
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    setVisitor(null)
    setEditing(null)
    if (visitorId !== null) load(visitorId)
  }, [visitorId, load])

  useEffect(() => {
    if (visitorId === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"][aria-modal="true"]:not([data-drawer])')) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [visitorId, onClose])

  if (visitorId === null) return null

  const updateItems = (items: Custody[]) => {
    setVisitor((v) => (v ? { ...v, custodyItems: items, custodyStatus: deriveCustodyStatus(items) } : v))
    onChanged()
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-navy-950/40" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Visitor details"
        data-drawer
        className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line bg-navy-800 px-6 py-5 text-white">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-400">Visitor details</p>
            {visitor ? (
              <>
                <h2 className="mt-1 truncate text-xl font-semibold">{visitor.fullName}</h2>
                <p className="mt-0.5 font-mono text-sm text-white/75">{visitor.visitorReference}</p>
              </>
            ) : (
              <div className="mt-2 h-6 w-48 animate-pulse rounded bg-white/10" />
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {visitor && canEdit && (
              <button onClick={() => setEditing(visitor)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10">
                <Pencil className="h-4 w-4" /> Edit details
              </button>
            )}
            <button onClick={onClose} className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close details">
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {error && <Alert tone="error" icon={<AlertTriangle className="h-4 w-4" />}>{error}</Alert>}
          {!visitor && !error && <div className="flex items-center gap-2 text-sm text-muted"><Spinner /> Loading…</div>}

          {visitor && (
            <div className="space-y-7">
              <div className="flex flex-wrap items-center gap-2">
                <VisitorStatusBadge status={visitor.status} />
                <CustodyStatusBadge status={visitor.custodyStatus} />
              </div>

              <section>
                <h3 className="mb-3 text-sm font-semibold text-navy-900">Personal information</h3>
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <DetailItem label="NIC / Passport number">
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold tracking-wide">
                      {visitor.identificationNumber}
                      <ShieldCheck className="h-3.5 w-3.5 text-gold-600" aria-label="Sensitive" />
                    </span>
                  </DetailItem>
                  <DetailItem label="Gender">{genderLabel(visitor.gender)}</DetailItem>
                  <DetailItem label="Phone number">{visitor.phoneNumber}</DetailItem>
                  <DetailItem label="Email address">{visitor.email ?? '—'}</DetailItem>
                  <DetailItem label="Residential address" className="sm:col-span-2">{visitor.address}</DetailItem>
                </dl>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold text-navy-900">Visit</h3>
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <DetailItem label="Purpose of visit">
                    {visitor.purpose}
                    {visitor.purpose !== visitor.categoryName && (
                      <span className="block text-xs text-muted">{visitor.categoryName}</span>
                    )}
                  </DetailItem>
                  <DetailItem label="Department">
                    {visitor.departmentName ?? '—'}
                    {visitor.departmentName && visitor.departmentId === null && (
                      <span className="block text-xs text-muted">Entered manually</span>
                    )}
                  </DetailItem>
                  <DetailItem label="Person to meet">
                    {visitor.personToMeetName ?? '—'}
                    {visitor.personToMeetName && visitor.personToMeetId === null && (
                      <span className="block text-xs text-muted">Entered manually</span>
                    )}
                    {visitor.personToMeetDesignation && visitor.personToMeetDesignation !== visitor.personToMeetName && (
                      <span className="block text-xs text-muted">{visitor.personToMeetDesignation}</span>
                    )}
                  </DetailItem>
                  <DetailItem label="Checked in by">{visitor.checkedInBy}</DetailItem>
                  <DetailItem label="Check-in">{formatDateTime(visitor.checkInTime)}</DetailItem>
                  <DetailItem label="Check-out">
                    {formatDateTime(visitor.checkOutTime)}
                    {visitor.checkedOutBy && <span className="block text-xs text-muted">by {visitor.checkedOutBy}</span>}
                  </DetailItem>
                </dl>
              </section>

              <IdCardImages visitor={visitor} />

              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy-900">
                  <Package className="h-4 w-4 text-gold-600" /> Device custody
                </h3>
                <CustodyItemList
                  items={visitor.custodyItems}
                  allowRelease={!readOnly && visitor.status === 'INSIDE'}
                  onReleased={(updated) => updateItems(visitor.custodyItems.map((i) => (i.id === updated.id ? updated : i)))}
                />
                {!readOnly && visitor.status === 'INSIDE' && (
                  <AddCustodyItem visitorId={visitor.id} onAdded={(item) => updateItems([...visitor.custodyItems, item])} />
                )}
              </section>
            </div>
          )}
        </div>

        {visitor && onDelete && (
          <footer className="flex justify-end gap-3 border-t border-line bg-page/60 px-6 py-4">
            <button className="btn btn-secondary" onClick={onClose}>Close</button>
            <button className="btn btn-danger" onClick={() => onDelete(visitor)}>
              <Trash2 className="h-4 w-4" /> Delete record
            </button>
          </footer>
        )}

        {!readOnly && visitor?.status === 'INSIDE' && (
          <footer className="flex justify-end gap-3 border-t border-line bg-page/60 px-6 py-4">
            <button className="btn btn-secondary" onClick={onClose}>Close</button>
            <button className="btn btn-primary" onClick={() => onCheckout(visitor)}>
              <LogOut className="h-4 w-4" /> Check out
            </button>
          </footer>
        )}
      </aside>

      <EditVisitorDialog
        visitor={editing}
        onClose={closeEditor}
        onSaved={(updated) => {
          setVisitor(updated)
          setEditing(null)
          onChanged()
        }}
      />
    </div>
  )
}

/**
 * Identity card photos. Hidden until a receptionist deliberately reveals them (reception screens
 * can be seen by others), and every image load is recorded in the audit trail by the backend.
 */
function IdCardImages({ visitor }: { visitor: VisitorDetail }) {
  const [revealed, setRevealed] = useState(false)
  const [enlarged, setEnlarged] = useState<IdCardSide | null>(null)
  const sides = ([['front', visitor.idCardFront], ['back', visitor.idCardBack]] as const)
    .filter(([, present]) => present)
    .map(([side]) => side)
  const label = (side: IdCardSide) => (side === 'front' ? 'Front side' : 'Back side')

  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy-900">
        <IdCard className="h-4 w-4 text-gold-600" /> Identity card images
      </h3>
      {sides.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-4 text-center text-sm text-muted">
          No identity card images were captured.
        </p>
      ) : !revealed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-soft-50 px-4 py-3">
          <p className="text-sm text-ink">
            {sides.map(label).join(' and ')} on file.
            <span className="block text-xs text-muted">Viewing is recorded in the audit trail.</span>
          </p>
          <button className="btn btn-secondary px-3 py-1.5 text-xs" onClick={() => setRevealed(true)}>
            <Eye className="h-3.5 w-3.5" /> Show images
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {sides.map((side) => (
            <figure key={side}>
              <button
                type="button"
                onClick={() => setEnlarged(side)}
                className="block w-full overflow-hidden rounded-lg border border-line bg-navy-950 transition-shadow hover:shadow-md"
                aria-label={`Enlarge identity card ${label(side).toLowerCase()}`}
              >
                <img src={visitorApi.idCardUrl(visitor.id, side)} alt={`Identity card ${label(side).toLowerCase()}`}
                  className="aspect-[1.586] w-full object-contain" />
              </button>
              <figcaption className="mt-1 text-xs text-muted">{label(side)} · click to enlarge</figcaption>
            </figure>
          ))}
        </div>
      )}

      <Modal open={enlarged !== null} onClose={() => setEnlarged(null)} size="lg" labelledBy="id-card-title"
        title={enlarged ? `${visitor.fullName} — identity card ${label(enlarged).toLowerCase()}` : ''}>
        {enlarged && (
          <img src={visitorApi.idCardUrl(visitor.id, enlarged)} alt={`Identity card ${label(enlarged).toLowerCase()}`}
            className="w-full rounded-md bg-navy-950 object-contain" />
        )}
      </Modal>
    </section>
  )
}

/** Collect an additional item from a visitor who is already inside. */
function AddCustodyItem({ visitorId, onAdded }: { visitorId: number; onAdded: (item: Custody) => void }) {
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [itemName, setItemName] = useState('')
  const [itemDescription, setItemDescription] = useState('')
  const [tokenNumber, setTokenNumber] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const qty = Number(quantity)
    if (!itemName.trim()) return setError('Item / device name is required')
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) return setError('Quantity must be 1–99')
    setSaving(true)
    setError(null)
    try {
      const item = await custodyApi.add(visitorId, itemName.trim(), itemDescription.trim(), tokenNumber.trim(), qty)
      onAdded(item)
      notify(`${item.itemName} taken into custody (${item.custodyReference}).`)
      setItemName('')
      setItemDescription('')
      setTokenNumber('')
      setQuantity('1')
      setOpen(false)
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button className="btn btn-ghost mt-3 px-3" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Collect another item
      </button>
    )
  }
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg border border-gold-500/40 bg-gold-50/40 p-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-[1.2fr_100px_1.5fr_80px]">
        <input className="input" placeholder="Item / device name" value={itemName} onChange={(e) => setItemName(e.target.value)} autoFocus maxLength={100} aria-label="Item / device name" />
        <input className="input tabular-nums" placeholder="Token no." value={tokenNumber} onChange={(e) => setTokenNumber(e.target.value)} maxLength={20} autoComplete="off" aria-label="Token number (optional)" />
        <input className="input" placeholder="Description (optional)" value={itemDescription} onChange={(e) => setItemDescription(e.target.value)} maxLength={300} aria-label="Description" />
        <input className="input" type="number" min={1} max={99} value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label="Quantity" />
      </div>
      {error && <p className="text-xs font-medium text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-secondary px-3 py-1.5 text-xs" onClick={() => setOpen(false)} disabled={saving}>Cancel</button>
        <button type="submit" className="btn btn-primary px-3 py-1.5 text-xs" disabled={saving}>
          {saving ? <Spinner className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} Take into custody
        </button>
      </div>
    </form>
  )
}
