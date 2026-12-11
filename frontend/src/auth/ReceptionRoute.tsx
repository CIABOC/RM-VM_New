import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

/**
 * Reception-only pages (visitor registration). Administrators have view-only access to visitors,
 * so they are sent back to the dashboard. The backend enforces the same rule.
 */
export function ReceptionRoute() {
  const { user } = useAuth()
  return user?.role === 'RECEPTIONIST' ? <Outlet /> : <Navigate to="/" replace />
}
