import { Navigate, Outlet } from 'react-router-dom'
import { Spinner } from '../components/ui'
import { LOGIN_PATH } from '../lib/access'
import { useAuth } from './AuthContext'

/**
 * Guards every internal page. Unauthenticated users go to the one sign-in page (/login).
 */
export function ProtectedRoute() {
  const { status } = useAuth()

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page" role="status" aria-label="Loading">
        <Spinner className="h-8 w-8 text-navy-800" />
      </div>
    )
  }
  if (status === 'anonymous') {
    // No "return to" page: the next sign-in (possibly by another user) always starts on the dashboard.
    return <Navigate to={LOGIN_PATH} replace />
  }
  return <Outlet />
}
