import { AlertCircle, Eye, EyeOff, KeyRound, Pencil, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toApiError } from '../../api/client'
import { adminApi } from '../../api/endpoints'
import type { AdminUser, Role } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/Toast'
import { Alert, cn, Modal, Spinner } from '../../components/ui'
import { ROLE_LABELS } from '../../lib/access'
import { formatDateTime } from '../../lib/format'
import { ActiveBadge, FormField, RowButton, SearchBox, Switch } from './adminUi'

const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,50}$/
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/
const PASSWORD_RULE = 'At least 8 characters, including a letter and a number'

const ALL_ROLES = Object.keys(ROLE_LABELS) as Role[]

type Errors = Record<string, string>

/** Readable random password (no look-alike characters) that satisfies the password rule. */
function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const all = letters + digits
  const bytes = crypto.getRandomValues(new Uint32Array(12))
  const chars = Array.from(bytes, (b) => all[b % all.length])
  chars[bytes[0] % 12] = letters[bytes[1] % letters.length]
  let digitIndex = bytes[2] % 12
  if (digitIndex === bytes[0] % 12) digitIndex = (digitIndex + 1) % 12
  chars[digitIndex] = digits[bytes[3] % digits.length]
  return chars.join('')
}

function validatePassword(password: string, confirm: string, errors: Errors) {
  if (!password) errors.password = 'Password is required'
  else if (!PASSWORD_PATTERN.test(password)) errors.password = PASSWORD_RULE
  if (password && confirm !== password) errors.confirmPassword = 'The passwords do not match'
}

/**
 * Staff accounts. With `roles` the page shows and creates only those roles (the Vehicle Users page
 * manages vehicle managers this way); the backend applies the same account rules either way.
 */
export function UsersAdminPage({ roles, title = 'User accounts', description }: {
  roles?: Role[]
  title?: string
  description?: ReactNode
} = {}) {
  const { user: me, refreshUser } = useAuth()
  const { notify } = useToast()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ user: AdminUser | null } | null>(null)
  const [resetting, setResetting] = useState<AdminUser | null>(null)

  const reload = useCallback(async () => {
    try {
      setUsers(await adminApi.users.list())
      setLoadError(null)
    } catch (err) {
      setLoadError(toApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const managed = useMemo(() => (roles ? users.filter((u) => roles.includes(u.role)) : users), [users, roles])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? managed.filter((u) => `${u.fullName} ${u.username}`.toLowerCase().includes(q)) : managed
  }, [managed, query])

  const afterSave = async (saved: AdminUser, message: string) => {
    notify(message)
    if (saved.id === me?.id) await refreshUser()
    await reload()
  }

  return (
    <section className="card">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div className="max-w-2xl">
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          <p className="mt-1 text-sm text-muted">
            {description ?? (
              <>
                Staff who can sign in. Receptionists check visitors in and out and handle custody; vehicle managers use only the
                Vehicle Management System; administrators can also use this area.
              </>
            )}{' '}
            Accounts are never deleted — disable an account to stop it signing in (it is signed out immediately).
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ user: null })}>
          <UserPlus className="h-4 w-4" /> Create account
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 px-6 py-4">
        <SearchBox value={query} onChange={setQuery} placeholder="Search by name or username…" />
        <span className="ml-auto text-xs text-muted">
          {managed.filter((u) => u.enabled).length} enabled of {managed.length}
        </span>
      </div>

      {loadError && (
        <div className="px-6 pb-4">
          <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} title="Could not load the accounts">{loadError}</Alert>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-y border-line bg-page text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-6 py-2.5 font-medium">Name</th>
              <th className="px-6 py-2.5 font-medium">Username</th>
              <th className="px-6 py-2.5 font-medium">Role</th>
              <th className="px-6 py-2.5 font-medium">Status</th>
              <th className="px-6 py-2.5 font-medium">Created</th>
              <th className="px-6 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center"><Spinner className="mx-auto h-6 w-6 text-navy-800" /></td></tr>
            ) : visible.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-muted">No accounts match the search.</td></tr>
            ) : (
              visible.map((u) => (
                <tr key={u.id} className={cn(!u.enabled && 'bg-page/50 text-muted')}>
                  <td className="px-6 py-3 font-medium text-ink">
                    {u.fullName}
                    {u.id === me?.id && <span className="ml-2 rounded bg-soft-50 px-1.5 py-0.5 text-[11px] font-semibold text-navy-700">You</span>}
                  </td>
                  <td className="px-6 py-3 font-mono text-xs">{u.username}</td>
                  <td className="px-6 py-3">
                    {u.role === 'ADMIN' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Administrator
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-ink">{ROLE_LABELS[u.role]}</span>
                    )}
                  </td>
                  <td className="px-6 py-3"><ActiveBadge active={u.enabled} activeLabel="Enabled" inactiveLabel="Disabled" /></td>
                  <td className="whitespace-nowrap px-6 py-3 text-xs text-muted">{formatDateTime(u.createdAt)}</td>
                  <td className="whitespace-nowrap px-6 py-2 text-right">
                    <RowButton onClick={() => setEditing({ user: u })}><Pencil className="h-3.5 w-3.5" /> Edit</RowButton>
                    <RowButton onClick={() => setResetting(u)}><KeyRound className="h-3.5 w-3.5" /> Reset password</RowButton>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <UserDialog
          user={editing.user}
          isSelf={editing.user?.id === me?.id}
          roleOptions={roles ?? ALL_ROLES}
          onClose={() => setEditing(null)}
          onSaved={async (saved) => {
            setEditing(null)
            await afterSave(saved, editing.user ? `Account “${saved.username}” updated.` : `Account “${saved.username}” created.`)
          }}
        />
      )}

      {resetting && (
        <PasswordDialog
          user={resetting}
          onClose={() => setResetting(null)}
          onSaved={async (saved) => {
            setResetting(null)
            await afterSave(saved, `Password of “${saved.username}” changed. Give the new password to the user in person.`)
          }}
        />
      )}
    </section>
  )
}

// ------------------------------------------------------------------ create / edit

function UserDialog({ user, isSelf, roleOptions, onClose, onSaved }: {
  user: AdminUser | null
  isSelf: boolean
  roleOptions: Role[]
  onClose: () => void
  onSaved: (saved: AdminUser) => Promise<void>
}) {
  const creating = user === null
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [username, setUsername] = useState(user?.username ?? '')
  const [role, setRole] = useState<Role>(
    user?.role ?? (roleOptions.includes('RECEPTIONIST') ? 'RECEPTIONIST' : roleOptions[0]),
  )
  const [enabled, setEnabled] = useState(user?.enabled ?? true)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const clear = (key: string) => errors[key] && setErrors(({ [key]: _removed, ...rest }) => rest)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const v: Errors = {}
    if (!fullName.trim()) v.fullName = 'Full name is required'
    if (!username.trim()) v.username = 'Username is required'
    else if (!USERNAME_PATTERN.test(username.trim())) v.username = '3–50 characters: letters, digits, dots, hyphens and underscores only'
    if (creating) validatePassword(password, confirmPassword, v)
    setErrors(v)
    if (Object.keys(v).length > 0) return

    setSaving(true)
    setFormError(null)
    try {
      const body = { fullName: fullName.trim(), username: username.trim(), role, enabled }
      const saved = creating
        ? await adminApi.users.create({ ...body, password })
        : await adminApi.users.update(user.id, body)
      await onSaved(saved)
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
      title={creating ? 'Create user account' : `Edit account — ${user.username}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="user-form" className="btn btn-primary" disabled={saving}>
            {saving && <Spinner />} {creating ? 'Create account' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{formError}</Alert>}

        <FormField id="user-fullName" label="Full name" required error={errors.fullName}>
          <input id="user-fullName" className={cn('input', errors.fullName && 'input-error')} value={fullName} maxLength={150}
            onChange={(e) => { setFullName(e.target.value); clear('fullName') }} autoComplete="off" data-autofocus />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="user-username" label="Username" required error={errors.username}
            hint={!creating && username.trim() !== user.username ? 'Changing the username signs this user out.' : 'Used to sign in.'}>
            <input id="user-username" className={cn('input font-mono', errors.username && 'input-error')} value={username} maxLength={50}
              onChange={(e) => { setUsername(e.target.value); clear('username') }} autoComplete="off" spellCheck={false} />
          </FormField>

          <FormField id="user-role" label="Role" required error={errors.role}
            hint={isSelf ? 'You cannot remove your own administrator role.' : undefined}>
            <select id="user-role" className="input" value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={isSelf}>
              {roleOptions.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </FormField>
        </div>

        {creating && (
          <PasswordFields
            password={password}
            confirmPassword={confirmPassword}
            errors={errors}
            onPassword={(v) => { setPassword(v); clear('password') }}
            onConfirm={(v) => { setConfirmPassword(v); clear('confirmPassword') }}
          />
        )}

        <Switch
          id="user-enabled"
          checked={enabled}
          onChange={setEnabled}
          disabled={isSelf}
          label="Account enabled"
          description={isSelf ? 'You cannot disable your own account.' : 'A disabled account cannot sign in and is signed out immediately.'}
        />
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ password reset

function PasswordDialog({ user, onClose, onSaved }: {
  user: AdminUser
  onClose: () => void
  onSaved: (saved: AdminUser) => Promise<void>
}) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const v: Errors = {}
    validatePassword(password, confirmPassword, v)
    setErrors(v)
    if (Object.keys(v).length > 0) return
    setSaving(true)
    setFormError(null)
    try {
      await onSaved(await adminApi.users.resetPassword(user.id, password))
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
      title={`Reset password — ${user.username}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="password-form" className="btn btn-primary" disabled={saving}>
            {saving ? <Spinner /> : <KeyRound className="h-4 w-4" />} Set new password
          </button>
        </>
      }
    >
      <form id="password-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-muted">
          Sets a new password for <strong className="text-ink">{user.fullName}</strong>. They are signed out of any open session
          and a sign-in lock from failed attempts is lifted.
        </p>
        {formError && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{formError}</Alert>}
        <PasswordFields
          password={password}
          confirmPassword={confirmPassword}
          errors={errors}
          autoFocus
          onPassword={(v) => { setPassword(v); setErrors(({ password: _p, ...rest }) => rest) }}
          onConfirm={(v) => { setConfirmPassword(v); setErrors(({ confirmPassword: _c, ...rest }) => rest) }}
        />
      </form>
    </Modal>
  )
}

function PasswordFields({ password, confirmPassword, errors, onPassword, onConfirm, autoFocus }: {
  password: string
  confirmPassword: string
  errors: Errors
  onPassword: (value: string) => void
  onConfirm: (value: string) => void
  autoFocus?: boolean
}) {
  const [visible, setVisible] = useState(false)

  const generate = () => {
    const value = generatePassword()
    onPassword(value)
    onConfirm(value)
    setVisible(true)
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id="user-password" label="Password" required error={errors.password} hint={PASSWORD_RULE}>
        <div className="relative">
          <input id="user-password" type={visible ? 'text' : 'password'} className={cn('input pr-10 font-mono', errors.password && 'input-error')}
            value={password} maxLength={128} onChange={(e) => onPassword(e.target.value)} autoComplete="new-password"
            data-autofocus={autoFocus ? true : undefined} />
          <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-2 text-muted hover:text-navy-800">
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </FormField>
      <FormField id="user-confirmPassword" label="Confirm password" required error={errors.confirmPassword}
        hint={<button type="button" onClick={generate} className="inline-flex items-center gap-1 font-semibold text-navy-800 hover:underline">
          <RefreshCw className="h-3 w-3" /> Generate a strong password
        </button>}>
        <input id="user-confirmPassword" type={visible ? 'text' : 'password'} className={cn('input font-mono', errors.confirmPassword && 'input-error')}
          value={confirmPassword} maxLength={128} onChange={(e) => onConfirm(e.target.value)} autoComplete="new-password" />
      </FormField>
    </div>
  )
}
