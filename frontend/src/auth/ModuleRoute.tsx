import { Navigate, Outlet } from 'react-router-dom'
import type { SystemModule } from '../api/types'
import { canUseModule, homeFor } from '../lib/access'
import { useAuth } from './AuthContext'

/**
 * Keeps an account inside the systems it may use: a vehicle manager opening a Visitor Management page
 * lands on the vehicle dashboard, a receptionist opening /vehicles/* lands on the visitor dashboard.
 * The backend refuses the same requests (403); this only avoids showing screens that cannot work.
 */
export function ModuleRoute({ module }: { module: SystemModule }) {
  const { user } = useAuth()
  if (!user) return null
  return canUseModule(user.role, module) ? <Outlet /> : <Navigate to={homeFor(user.role, module)} replace />
}
