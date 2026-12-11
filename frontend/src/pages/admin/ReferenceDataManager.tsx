import { AlertCircle, EyeOff, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toApiError } from '../../api/client'
import { useToast } from '../../components/Toast'
import { Alert, cn, Modal, Spinner } from '../../components/ui'
import { FormField, RowButton, SearchBox, Switch } from './adminUi'

export type FormValues = Record<string, string | boolean>

export interface FieldDef {
  key: string
  label: string
  kind: 'text' | 'select' | 'switch'
  required?: boolean
  maxLength?: number
  placeholder?: string
  hint?: ReactNode
  options?: { value: string; label: string }[]
  /** Explanation under a switch. */
  description?: ReactNode
}

export interface ColumnDef<T> {
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

type StatusFilter = 'all' | 'active' | 'inactive'

/**
 * List / add / edit / activate / delete screen for one kind of check-in form reference data.
 * Rows referenced by past visits cannot be deleted (the server answers 409 IN_USE); they can be
 * deactivated, which hides them from the check-in form only.
 */
export function ReferenceDataManager<T>({
  singular,
  plural,
  intro,
  load,
  save,
  remove,
  getId,
  getName,
  isActive,
  toValues,
  fields,
  columns,
  searchText,
  toolbar,
}: {
  singular: string
  plural: string
  intro: ReactNode
  load: () => Promise<T[]>
  save: (id: number | null, values: FormValues) => Promise<T>
  remove: (id: number) => Promise<void>
  getId: (row: T) => number
  getName: (row: T) => string
  isActive: (row: T) => boolean
  /** Form values for a row, or the defaults for a new entry when row is null. */
  toValues: (row: T | null) => FormValues
  fields: FieldDef[]
  columns: ColumnDef<T>[]
  searchText: (row: T) => string
  toolbar?: ReactNode
}) {
  const { notify } = useToast()
  const [rows, setRows] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [editing, setEditing] = useState<{ row: T | null } | null>(null)
  const [deleting, setDeleting] = useState<T | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const reload = useCallback(async () => {
    try {
      setRows(await load())
      setLoadError(null)
    } catch (err) {
      setLoadError(toApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [load])

  useEffect(() => {
    void reload()
  }, [reload])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (status === 'active' && !isActive(row)) return false
      if (status === 'inactive' && isActive(row)) return false
      return !q || searchText(row).toLowerCase().includes(q)
    })
  }, [rows, query, status, isActive, searchText])

  const activeCount = rows.filter(isActive).length

  const toggleActive = async (row: T) => {
    const id = getId(row)
    setBusyId(id)
    try {
      await save(id, { ...toValues(row), active: !isActive(row) })
      notify(`“${getName(row)}” ${isActive(row) ? 'deactivated — hidden from the check-in form' : 'activated'}.`)
      await reload()
    } catch (err) {
      notify(toApiError(err).message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="card">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div className="max-w-2xl">
          <h2 className="text-base font-semibold capitalize text-navy-900">{plural}</h2>
          <p className="mt-1 text-sm text-muted">{intro}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ row: null })}>
          <Plus className="h-4 w-4" /> Add {singular}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 px-6 py-4">
        <SearchBox value={query} onChange={setQuery} placeholder={`Search ${plural}…`} />
        <select className="input w-auto py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}
          aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>
        {toolbar}
        <span className="ml-auto text-xs text-muted">{activeCount} active of {rows.length}</span>
      </div>

      {loadError && (
        <div className="px-6 pb-4">
          <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} title={`Could not load the ${plural}`}>{loadError}</Alert>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-y border-line bg-page text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              {columns.map((c) => <th key={c.header} className={cn('px-6 py-2.5 font-medium', c.className)}>{c.header}</th>)}
              <th className="px-6 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr><td colSpan={columns.length + 1} className="px-6 py-10 text-center"><Spinner className="mx-auto h-6 w-6 text-navy-800" /></td></tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-6 py-10 text-center text-sm text-muted">
                  {rows.length === 0 ? `No ${plural} yet. Use “Add ${singular}” to create the first one.` : `No ${plural} match the filter.`}
                </td>
              </tr>
            ) : (
              visible.map((row) => {
                const id = getId(row)
                return (
                  <tr key={id} className={cn(!isActive(row) && 'bg-page/50 text-muted')}>
                    {columns.map((c) => <td key={c.header} className={cn('px-6 py-3', c.className)}>{c.cell(row)}</td>)}
                    <td className="whitespace-nowrap px-6 py-2 text-right">
                      <RowButton onClick={() => setEditing({ row })}><Pencil className="h-3.5 w-3.5" /> Edit</RowButton>
                      <RowButton onClick={() => toggleActive(row)} disabled={busyId === id}>
                        {busyId === id ? <Spinner className="h-3.5 w-3.5" /> : isActive(row) ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {isActive(row) ? 'Deactivate' : 'Activate'}
                      </RowButton>
                      <RowButton tone="danger" onClick={() => setDeleting(row)}><Trash2 className="h-3.5 w-3.5" /> Delete</RowButton>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <EditDialog
          title={editing.row ? `Edit ${singular}` : `Add ${singular}`}
          initial={toValues(editing.row)}
          fields={fields}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            const saved = await save(editing.row ? getId(editing.row) : null, values)
            notify(`“${getName(saved)}” ${editing.row ? 'updated' : 'added'}.`)
            setEditing(null)
            await reload()
          }}
        />
      )}

      {deleting && (
        <DeleteDialog
          name={getName(deleting)}
          singular={singular}
          onClose={() => setDeleting(null)}
          onDelete={async () => {
            await remove(getId(deleting))
            notify(`“${getName(deleting)}” deleted.`)
            setDeleting(null)
            await reload()
          }}
        />
      )}
    </section>
  )
}

function EditDialog({ title, initial, fields, onClose, onSave }: {
  title: string
  initial: FormValues
  fields: FieldDef[]
  onClose: () => void
  onSave: (values: FormValues) => Promise<void>
}) {
  const [values, setValues] = useState<FormValues>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (key: string, value: string | boolean) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const clientErrors: Record<string, string> = {}
    for (const f of fields) {
      if (f.required && f.kind !== 'switch' && !String(values[f.key] ?? '').trim()) clientErrors[f.key] = `${f.label} is required`
    }
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return
    setSaving(true)
    setFormError(null)
    try {
      await onSave(values)
    } catch (err) {
      const apiError = toApiError(err)
      setErrors(apiError.fieldErrors)
      setFormError(Object.keys(apiError.fieldErrors).length > 0 ? null : apiError.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="reference-data-form" className="btn btn-primary" disabled={saving}>
            {saving && <Spinner />} Save
          </button>
        </>
      }
    >
      <form id="reference-data-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{formError}</Alert>}
        {fields.map((f, index) => {
          const id = `ref-${f.key}`
          if (f.kind === 'switch') {
            return (
              <div key={f.key}>
                <Switch id={id} checked={Boolean(values[f.key])} onChange={(v) => set(f.key, v)} label={f.label} description={f.description} />
                {errors[f.key] && <p className="mt-1.5 text-xs font-medium text-red-700">{errors[f.key]}</p>}
              </div>
            )
          }
          return (
            <FormField key={f.key} id={id} label={f.label} required={f.required} hint={f.hint} error={errors[f.key]}>
              {f.kind === 'select' ? (
                <select id={id} className={cn('input', errors[f.key] && 'input-error')} value={String(values[f.key] ?? '')}
                  onChange={(e) => set(f.key, e.target.value)} data-autofocus={index === 0 ? true : undefined}>
                  <option value="">Select…</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input id={id} className={cn('input', errors[f.key] && 'input-error')} value={String(values[f.key] ?? '')}
                  onChange={(e) => set(f.key, e.target.value)} maxLength={f.maxLength} placeholder={f.placeholder}
                  autoComplete="off" data-autofocus={index === 0 ? true : undefined} />
              )}
            </FormField>
          )
        })}
      </form>
    </Modal>
  )
}

function DeleteDialog({ name, singular, onClose, onDelete }: {
  name: string
  singular: string
  onClose: () => void
  onDelete: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onDelete()
    } catch (err) {
      setError(toApiError(err).message)
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Delete ${singular}?`}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose} disabled={busy}>{error ? 'Close' : 'Cancel'}</button>
          {!error && (
            <button className="btn btn-danger" onClick={confirm} disabled={busy} data-autofocus>
              {busy ? <Spinner /> : <Trash2 className="h-4 w-4" />} Delete
            </button>
          )}
        </>
      }
    >
      {error ? (
        <Alert tone="warning" icon={<AlertCircle className="h-4 w-4" />} title="Cannot delete">{error}</Alert>
      ) : (
        <p className="text-sm text-ink">
          <strong>“{name}”</strong> will be removed permanently. Entries already used on past visits cannot be deleted —
          deactivate them instead to hide them from the check-in form.
        </p>
      )}
    </Modal>
  )
}
