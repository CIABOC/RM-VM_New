import { ShieldAlert } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { Alert } from '../components/ui'
import { useAuth } from './AuthContext'

/**
 * Guards the administration pages. The backend enforces the same rule on /api/admin/**;
 * this only keeps reception staff from opening screens they cannot use.
 */
export function AdminRoute() {
  const { user } = useAuth()
  if (user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-xl">
        <Alert tone="error" icon={<ShieldAlert className="h-4 w-4" />} title="Administrators only">
          Your account does not have access to the administration area.{' '}
          <Link to="/" className="font-semibold underline">Back to the dashboard</Link>
        </Alert>
      </div>
    )
  }
  return <Outlet />
}
