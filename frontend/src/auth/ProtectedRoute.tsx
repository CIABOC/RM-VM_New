import { Navigate, Outlet } from 'react-router-dom'
import { Spinner } from '../components/ui'
import { useAuth } from './AuthContext'

/** Guards every internal page; unauthenticated users are sent to the login page. */
export function ProtectedRoute() {
  const { status } = useAuth()

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Spinner className="h-8 w-8 text-navy-800" />
      </div>
    )
  }
  if (status === 'anonymous') {
    // No "return to" page: the next sign-in (possibly by another user) always starts on the dashboard.
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}
