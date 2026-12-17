import { AlertCircle, Eye, EyeOff, Lock, LogIn, ShieldCheck, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { toApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Alert, Emblem, Spinner } from '../components/ui'
import { homeFor } from '../lib/access'

/**
 * The only sign-in page, for every account of both systems (same accounts and session). After signing
 * in, administrators and reception staff open Visitor Management and gate officers (vehicle managers)
 * open Vehicle Management.
 */
export function LoginPage() {
  const { status, user, login, sessionExpired } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'authenticated' && user) {
    return <Navigate to={homeFor(user.role)} replace />
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter your username and password.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const me = await login(username.trim(), password)
      // Every sign-in starts on the dashboard, never on the page the previous user was viewing.
      navigate(homeFor(me.role), { replace: true })
    } catch (err) {
      const apiError = toApiError(err)
      setError(apiError.status === 401 ? 'Invalid username or password.' : apiError.message)
      setPassword('')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-navy-900">
      {/* Subtle institutional backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #c9a13b 0, transparent 35%), radial-gradient(circle at 80% 80%, #dce5ef 0, transparent 40%)',
        }}
        aria-hidden="true"
      />
      <div className="h-1 bg-gold-500" />

      <main className="relative flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex flex-col items-center text-center">
            <Emblem className="h-28 w-auto drop-shadow-lg" />
            <h1 className="mt-6 text-xl font-semibold leading-snug text-white sm:text-[22px]">
              Commission to Investigate Allegations
              <br />
              of Bribery or Corruption
            </h1>
            <div className="mt-4 flex items-center gap-3">
              <span className="h-px w-10 bg-gold-500/70" />
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-400">Visitor &amp; Vehicle Management</p>
              <span className="h-px w-10 bg-gold-500/70" />
            </div>
          </div>

          <div className="rounded-xl bg-white p-8 shadow-2xl">
            <h2 className="text-lg font-semibold text-navy-900">Sign in</h2>
            <p className="mt-1 text-sm text-muted">Authorised reception staff, gate officers and administrators only.</p>

            {sessionExpired && !error && (
              <Alert tone="warning" icon={<AlertCircle className="h-4 w-4" />} className="mt-5">
                Your session has expired. Please sign in again.
              </Alert>
            )}
            {error && (
              <Alert tone="error" icon={<AlertCircle className="h-4 w-4" />} className="mt-5">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <label htmlFor="username" className="label">Username</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="username"
                    className="input pl-10"
                    autoComplete="username"
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={submitting}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="label">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className="input pl-10 pr-11"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-2 text-muted hover:text-navy-800"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary w-full py-3 text-[15px]" disabled={submitting}>
                {submitting ? <Spinner /> : <LogIn className="h-4 w-4" />}
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>

          <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-white/55">
            <ShieldCheck className="h-3.5 w-3.5" />
            Unauthorised access is prohibited. All activity is logged.
          </p>
        </div>
      </main>
    </div>
  )
}
