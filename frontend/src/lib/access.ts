import type { Role, SystemModule } from '../api/types'

/**
 * Who may use which system. This mirrors the server's rules (SystemModule.java and SecurityConfig);
 * the server is what actually enforces them, the client only keeps people off screens they cannot use.
 */
const MODULE_ROLES: Record<SystemModule, readonly Role[]> = {
  VISITOR: ['ADMIN', 'RECEPTIONIST'],
  VEHICLE: ['ADMIN', 'VEHICLE_MANAGER'],
}

/** The one sign-in page for every account of both systems. */
export const LOGIN_PATH = '/login'
export const VISITOR_HOME = '/'
export const VEHICLE_HOME = '/vehicles/dashboard'

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  RECEPTIONIST: 'Receptionist',
  VEHICLE_MANAGER: 'Vehicle Manager',
}

/** Name on the account button in the top bar. */
export const ACCOUNT_BUTTON_LABELS: Record<Role, string> = {
  ADMIN: 'Administration',
  RECEPTIONIST: 'Reception',
  VEHICLE_MANAGER: 'Gate Officer',
}

export function canUseModule(role: Role | null | undefined, module: SystemModule): boolean {
  return role != null && MODULE_ROLES[module].includes(role)
}

/** Only administrators change the company vehicle list behind the gate check-in dropdown. */
export function canManageCompanyVehicles(role: Role | null | undefined): boolean {
  return role === 'ADMIN'
}

/**
 * Start page after signing in, or when opening a system the account cannot use. The preferred system
 * wins when the role may use it; otherwise the role's own system.
 */
export function homeFor(role: Role, preferred: SystemModule = 'VISITOR'): string {
  if (canUseModule(role, preferred)) return preferred === 'VEHICLE' ? VEHICLE_HOME : VISITOR_HOME
  return canUseModule(role, 'VISITOR') ? VISITOR_HOME : VEHICLE_HOME
}

export interface NavEntry {
  to: string
  label: string
  /** Match the address exactly (for index-like pages). */
  end?: boolean
}

/** Vehicle Management administration (company vehicle list, vehicle manager accounts). */
export const VEHICLE_ADMIN = '/vehicles/admin'

const GATE_NAV: NavEntry[] = [
  { to: VEHICLE_HOME, label: 'Dashboard' },
  { to: '/vehicles/check-in', label: 'Check In' },
  { to: '/vehicles/check-out', label: 'Check Out' },
  { to: '/vehicles/history', label: 'History' },
]

/**
 * Vehicle Management (gate log) menu for a role: vehicle managers record vehicles coming in and going
 * out; administrators view the history and maintain the company vehicle list and vehicle manager accounts.
 */
export function vehicleNavFor(role: Role | null | undefined): NavEntry[] {
  if (role === 'VEHICLE_MANAGER') return GATE_NAV
  // Like Visitor Management: administrators view the records and run administration, but do not
  // record entries and exits themselves.
  if (role === 'ADMIN') {
    return [{ to: VEHICLE_HOME, label: 'Dashboard' }, { to: '/vehicles/history', label: 'History' }, { to: VEHICLE_ADMIN, label: 'Administration' }]
  }
  return []
}
