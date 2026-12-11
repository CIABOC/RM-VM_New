import { AlertCircle, AlertTriangle, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toApiError } from '../api/client'
import { adminApi } from '../api/endpoints'
import { useToast } from './Toast'
import { Alert, cn, Modal, Spinner } from './ui'

export interface DeleteVisitorTarget {
  id: number
  fullName: string
  visitorReference: string
}

/**
 * Administrator-only: permanently deletes a visit record with its custody records and identity
 * card images. A reason is required and kept in the audit log with a summary of the record.
 */
export function DeleteVisitorDialog({ target, onClose, onDeleted }: {
  target: DeleteVisitorTarget | null
  onClose: () => void
  onDeleted: () => void
}) {
  const { notify } = useToast()
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setReason('')
    setReasonError(null)
    setError(null)
    setBusy(false)
  }, [target])

  if (!target) return null

  const confirm = async () => {
    if (!reason.trim()) {
      setReasonError('Give the reason for deleting this record')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await adminApi.visitors.remove(target.id, reason.trim())
      notify(`Visit ${target.visitorReference} (${target.fullName}) deleted.`)
      onDeleted()
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.fieldErrors.reason) setReasonError(apiError.fieldErrors.reason)
      else setError(apiError.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title="Delete visitor record?"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-danger" onClick={confirm} disabled={busy}>
            {busy ? <Spinner /> : <Trash2 className="h-4 w-4" />} Delete permanently
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-page px-4 py-3 text-sm">
          <p className="font-semibold text-ink">{target.fullName}</p>
          <p className="font-mono text-xs text-muted">{target.visitorReference}</p>
        </div>

        <Alert tone="warning" icon={<AlertTriangle className="h-4 w-4" />} title="This cannot be undone">
          The visit, its custody records and its identity card images are removed permanently. The audit log keeps a
          summary with your name and the reason. Visitors with devices still held at reception cannot be deleted.
        </Alert>

        {error && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{error}</Alert>}

        <div>
          <label htmlFor="delete-reason" className="label">
            Reason for deleting<span className="ml-0.5 text-red-600">*</span>
          </label>
          <textarea
            id="delete-reason"
            rows={3}
            maxLength={300}
            className={cn('input resize-none', reasonError && 'input-error')}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              setReasonError(null)
            }}
            placeholder="e.g. Duplicate check-in entered by mistake"
            data-autofocus
          />
          {reasonError ? (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700" role="alert">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {reasonError}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted">Recorded in the audit log. {300 - reason.length} characters left.</p>
          )}
        </div>
      </div>
    </Modal>
  )
}
