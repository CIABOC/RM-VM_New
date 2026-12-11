import { PackageCheck, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { toApiError } from '../api/client'
import { custodyApi } from '../api/endpoints'
import type { Custody } from '../api/types'
import { formatDateTime } from '../lib/format'
import { useToast } from './Toast'
import { cn, CustodyStatusBadge, Spinner } from './ui'

/**
 * Custody items of one visitor, with an inline two-step "Mark returned" action for items that are
 * still pending release (the release is recorded with time and receptionist by the backend).
 */
export function CustodyItemList({ items, onReleased, allowRelease = true }: {
  items: Custody[]
  onReleased: (updated: Custody) => void
  allowRelease?: boolean
}) {
  const { notify } = useToast()
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const release = async (item: Custody) => {
    setBusyId(item.id)
    try {
      const updated = await custodyApi.release(item.id)
      onReleased(updated)
      notify(`${item.itemName} (${item.custodyReference}) returned to the visitor.`)
    } catch (err) {
      notify(toApiError(err).message, 'error')
    } finally {
      setBusyId(null)
      setConfirmId(null)
    }
  }

  if (items.length === 0) {
    return <p className="rounded-lg border border-dashed border-line px-4 py-4 text-center text-sm text-muted">No items were taken into custody.</p>
  }

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
      {items.map((item) => (
        <li key={item.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3', item.status === 'PENDING_RELEASE' && 'bg-amber-50/50')}>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-ink">{item.itemName}</span>
              {item.quantity > 1 && <span className="text-xs font-semibold text-muted">× {item.quantity}</span>}
              {item.tokenNumber && (
                <span className="rounded border border-navy-700/25 bg-white px-1.5 py-0.5 text-xs font-semibold tabular-nums text-navy-800">
                  Token {item.tokenNumber}
                </span>
              )}
              <CustodyStatusBadge status={item.status} />
            </div>
            {item.itemDescription && <p className="mt-0.5 text-xs text-muted">{item.itemDescription}</p>}
            <p className="mt-1 text-xs text-muted">
              <span className="font-mono font-semibold text-navy-700">{item.custodyReference}</span>
              {' · '}Collected {formatDateTime(item.collectionTime)} by {item.collectedBy}
              {item.releaseTime && <> · Returned {formatDateTime(item.releaseTime)} by {item.releasedBy}</>}
            </p>
          </div>

          {allowRelease && item.status === 'PENDING_RELEASE' && (
            confirmId === item.id ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-ink">Item handed back?</span>
                <button className="btn btn-primary px-3 py-1.5 text-xs" onClick={() => release(item)} disabled={busyId === item.id} data-autofocus>
                  {busyId === item.id ? <Spinner className="h-3.5 w-3.5" /> : <PackageCheck className="h-3.5 w-3.5" />}
                  Confirm
                </button>
                <button className="btn btn-secondary px-3 py-1.5 text-xs" onClick={() => setConfirmId(null)} disabled={busyId === item.id}>
                  Cancel
                </button>
              </div>
            ) : (
              <button className="btn btn-secondary px-3 py-1.5 text-xs" onClick={() => setConfirmId(item.id)}>
                <Undo2 className="h-3.5 w-3.5" /> Mark returned
              </button>
            )
          )}
        </li>
      ))}
    </ul>
  )
}
