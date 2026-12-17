import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toApiError } from '../api/client'
import { authApi } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import { Alert, cn, DetailItem, SectionTitle, Spinner } from '../components/ui'
import { FormField } from './admin/adminUi'
import { ROLE_LABELS } from '../lib/access'

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/
const PASSWORD_RULE = 'At least 8 characters, including a letter and a number'

type Errors = Record<string, string>

/** The signed-in user's own account: profile details and password change. */
export function AccountPage() {
  const { user } = useAuth()
  const { notify } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [changed, setChanged] = useState(false)

  const clear = (key: string) => {
    setChanged(false)
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const v: Errors = {}
    if (!currentPassword) v.currentPassword = 'Enter your current password'
    if (!newPassword) v.newPassword = 'Enter a new password'
    else if (!PASSWORD_PATTERN.test(newPassword)) v.newPassword = PASSWORD_RULE
    else if (newPassword === currentPassword) v.newPassword = 'Choose a password different from the current one'
    if (newPassword && confirmPassword !== newPassword) v.confirmPassword = 'The passwords do not match'
    setErrors(v)
    if (Object.keys(v).length > 0) return

    setSaving(true)
    setFormError(null)
    try {
      await authApi.changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setVisible(false)
      setChanged(true)
      notify('Your password has been changed.')
    } catch (err) {
      const apiError = toApiError(err)
      setErrors(apiError.fieldErrors)
      setFormError(Object.keys(apiError.fieldErrors).length > 0 ? null : apiError.message)
    } finally {
      setSaving(false)
    }
  }

  const passwordInput = (id: string, value: string, onChange: (v: string) => void, autoComplete: string, error?: string) => (
    <input
      id={id}
      type={visible ? 'text' : 'password'}
      className={cn('input', error && 'input-error')}
      value={value}
      maxLength={128}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
    />
  )

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-navy-900">My Account</h1>
        <p className="mt-1 text-sm text-muted">Your sign-in details. To change your name or username, ask an administrator.</p>
      </div>

      <section className="card mb-6 p-6">
        <SectionTitle icon={<UserRound className="h-4 w-4" />}>Profile</SectionTitle>
        <dl className="grid gap-5 sm:grid-cols-3">
          <DetailItem label="Full name">{user?.fullName}</DetailItem>
          <DetailItem label="Username"><span className="font-mono">{user?.username}</span></DetailItem>
          <DetailItem label="Role">
            {user?.role === 'ADMIN' ? (
              <span className="inline-flex items-center gap-1 font-semibold text-gold-700"><ShieldCheck className="h-4 w-4" /> Administrator</span>
            ) : user ? ROLE_LABELS[user.role] : ''}
          </DetailItem>
        </dl>
      </section>

      <section className="card p-6">
        <SectionTitle
          icon={<KeyRound className="h-4 w-4" />}
          aside={
            <button type="button" onClick={() => setVisible((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:underline">
              {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {visible ? 'Hide passwords' : 'Show passwords'}
            </button>
          }
        >
          Change Password
        </SectionTitle>

        <form onSubmit={submit} noValidate className="space-y-5">
          {changed && (
            <Alert tone="success" icon={<CheckCircle2 className="h-4 w-4" />} title="Password changed">
              Use the new password next time you sign in. Any other open sessions of your account have been signed out.
            </Alert>
          )}
          {formError && <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />}>{formError}</Alert>}

          <div className="sm:max-w-sm">
            <FormField id="currentPassword" label="Current password" required error={errors.currentPassword}>
              {passwordInput('currentPassword', currentPassword, (v) => { setCurrentPassword(v); clear('currentPassword') }, 'current-password', errors.currentPassword)}
            </FormField>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="newPassword" label="New password" required error={errors.newPassword} hint={PASSWORD_RULE}>
              {passwordInput('newPassword', newPassword, (v) => { setNewPassword(v); clear('newPassword') }, 'new-password', errors.newPassword)}
            </FormField>
            <FormField id="confirmPassword" label="Confirm new password" required error={errors.confirmPassword}>
              {passwordInput('confirmPassword', confirmPassword, (v) => { setConfirmPassword(v); clear('confirmPassword') }, 'new-password', errors.confirmPassword)}
            </FormField>
          </div>

          <div className="flex justify-end border-t border-line pt-5">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Spinner /> : <KeyRound className="h-4 w-4" />}
              {saving ? 'Changing…' : 'Change password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
