import { AlertTriangle, CheckCircle2, LogOut, ShieldAlert } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toApiError } from '../api/client'
import { custodyApi, visitorApi } from '../api/endpoints'
import type { Custody, VisitorDetail } from '../api/types'
import { CustodyItemList } from './CustodyItemList'
import { useToast } from './Toast'
import { Alert, Modal, Spinner } from './ui'

export interface CheckoutTarget {
  id: number
  fullName: string
  visitorReference: string
}

/**
 * Checkout confirmation. Custody is verified with the backend before confirming; pending items
 * block the checkout and can be marked as returned right here. The backend enforces the same rule.
 */
export function CheckoutDialog({ target, onClose, onCheckedOut }: {
  target: CheckoutTarget | null
  onClose: () => void
  onCheckedOut: (visitor: VisitorDetail | null) => void
}) {
  const { notify } = useToast()
  const [items, setItems] = useState<Custody[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const loadCustody = useCallback(async (visitorId: number) => {
    setLoadError(null)
    try {
      setItems(await custodyApi.forVisitor(visitorId))
    } catch (err) {
      setLoadError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    setItems(null)
    setSubmitError(null)
    if (target) loadCustody(target.id)
  }, [target, loadCustody])

  if (!target) return null

  const pending = items?.filter((i) => i.status === 'PENDING_RELEASE') ?? []
  const blocked = pending.length > 0

  const confirm = async () => {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const result = await visitorApi.checkout(target.id)
      notify(`${result.fullName} (${result.visitorReference}) checked out.`)
      onCheckedOut(result)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === 'ALREADY_CHECKED_OUT') {
        notify(apiError.message, 'error')
        onCheckedOut(null)
        return
      }
      setSubmitError(apiError.message)
      if (apiError.code === 'CUSTODY_PENDING_RELEASE') loadCustody(target.id)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={submitting ? () => {} : onClose}
      title="Check out visitor"
      size="lg"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={confirm}
            disabled={submitting || items === null || blocked}
            data-autofocus={!blocked || undefined}
          >
            {submitting ? <Spinner /> : <LogOut className="h-4 w-4" />}
            Confirm checkout
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-soft-50 px-4 py-3">
          <p className="font-semibold text-navy-900">{target.fullName}</p>
          <p className="font-mono text-xs font-semibold text-navy-700">{target.visitorReference}</p>
        </div>

        {items === null && !loadError && (
          <div className="flex items-center gap-2 text-sm text-muted"><Spinner /> Verifying device custody…</div>
        )}
        {loadError && <Alert tone="error" icon={<AlertTriangle className="h-4 w-4" />}>{loadError}</Alert>}

        {items !== null && blocked && (
          <Alert tone="warning" icon={<ShieldAlert className="h-4 w-4" />} title="Checkout blocked — items still in custody">
            {pending.length} item{pending.length === 1 ? ' is' : 's are'} pending release. Hand {pending.length === 1 ? 'it' : 'them'} back
            to the visitor and mark {pending.length === 1 ? 'it' : 'each one'} as returned below before checking out.
          </Alert>
        )}
        {items !== null && !blocked && (
          <Alert tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
            {items.length === 0
              ? 'No device custody for this visitor.'
              : 'All custody items have been returned.'}{' '}
            The checkout time will be recorded automatically.
          </Alert>
        )}

        {items !== null && items.length > 0 && (
          <CustodyItemList
            items={items}
            onReleased={(updated) => setItems((all) => all?.map((i) => (i.id === updated.id ? updated : i)) ?? null)}
          />
        )}

        {submitError && <Alert tone="error" icon={<AlertTriangle className="h-4 w-4" />}>{submitError}</Alert>}
      </div>
    </Modal>
  )
}
