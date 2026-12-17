import {
  ArrowLeftRight,
  ClipboardList,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { Suspense } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { LOGIN_PATH, VEHICLE_HOME, VISITOR_HOME, vehicleNavFor } from '../../lib/access'
import { cn, Emblem, Spinner } from '../ui'
import { UserMenu } from '../UserMenu'

const ICONS: Record<string, LucideIcon> = {
  [VEHICLE_HOME]: LayoutDashboard,
  '/vehicles/check-in': LogIn,
  '/vehicles/check-out': LogOut,
  '/vehicles/history': History,
  '/vehicles/admin': Settings,
}

/** Layout of the Vehicle Management System (gate log): same branding as Visitor Management, its own menu. */
export function VehicleShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const nav = vehicleNavFor(user?.role)
  const isAdmin = user?.role === 'ADMIN'

  const handleLogout = async () => {
    await logout()
    navigate(LOGIN_PATH, { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 bg-navy-800 text-white shadow-md">
        <div className="mx-auto flex h-[72px] max-w-[1400px] items-center gap-5 px-6">
          <NavLink to={VEHICLE_HOME} className="flex min-w-0 items-center gap-3.5">
            <Emblem className="h-12 w-auto shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[15px] font-semibold tracking-tight">
                <span className="hidden 2xl:inline">Commission to Investigate Allegations of Bribery or Corruption</span>
                <span className="2xl:hidden">CIABOC</span>
              </p>
              <p className="mt-0.5 text-xs font-medium uppercase tracking-[0.14em] text-gold-400">Vehicle Management System</p>
            </div>
          </NavLink>

          <nav className="ml-auto flex h-full items-stretch" aria-label="Vehicle management">
            {nav.map(({ to, label }) => {
              const Icon = ICONS[to] ?? ClipboardList
              return (
                <NavLink
                  key={to}
                  to={to}
                  title={label}
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center gap-2 px-3 text-sm font-medium transition-colors',
                      isActive ? 'text-white' : 'text-white/70 hover:text-white',
                      isActive && 'after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t after:bg-gold-500',
                    )
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden lg:inline">{label}</span>
                </NavLink>
              )
            })}
            {isAdmin && (
              <NavLink
                to={VISITOR_HOME}
                title="Switch to the Visitor Management System"
                className="flex items-center gap-2 px-3 text-sm font-medium text-gold-400 transition-colors hover:text-gold-100"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                <span className="hidden xl:inline">Visitor Management</span>
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-3 border-l border-white/15 pl-4">
            <UserMenu accountPath="/vehicles/account" onLogout={handleLogout} />
          </div>
        </div>
        <div className="h-[3px] bg-gold-500" />
      </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">
        <Suspense fallback={<div className="flex justify-center py-16" role="status" aria-label="Loading"><Spinner className="h-8 w-8 text-navy-800" /></div>}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs text-muted">
          <span>© {new Date().getFullYear()} Commission to Investigate Allegations of Bribery or Corruption, Sri Lanka</span>
          <span>Authorised use only · All actions are recorded</span>
        </div>
      </footer>
    </div>
  )
}
