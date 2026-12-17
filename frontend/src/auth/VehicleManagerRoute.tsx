import { Navigate, Outlet } from 'react-router-dom'
import { VEHICLE_HOME } from '../lib/access'
import { useAuth } from './AuthContext'

/**
 * Gate pages (vehicle check-in and check-out) are for vehicle managers. Administrators have view-only
 * access to the gate records, like visitors in Visitor Management, so they are sent back to the dashboard.
 */
export function VehicleManagerRoute() {
  const { user } = useAuth()
  return user?.role === 'VEHICLE_MANAGER' ? <Outlet /> : <Navigate to={VEHICLE_HOME} replace />
}
