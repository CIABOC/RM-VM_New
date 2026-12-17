import { ShieldAlert } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import type { Role } from '../api/types'
import { Alert } from '../components/ui'
import { useAuth } from './AuthContext'

/** Pages for some roles only; others see an explanation instead of a screen they cannot use. */
export function RoleRoute({ roles, title, message, homePath }: {
  roles: readonly Role[]
  title: string
  message: string
  homePath: string
}) {
  const { user } = useAuth()
  if (!user || !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl">
        <Alert tone="error" icon={<ShieldAlert className="h-4 w-4" />} title={title}>
          {message}{' '}
          <Link to={homePath} className="font-semibold underline">Back to the dashboard</Link>
        </Alert>
      </div>
    )
  }
  return <Outlet />
}
