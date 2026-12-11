import { LayoutDashboard, LogOut, Settings, UserPlus, UserRound, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { cn, Emblem } from './ui'

const DASHBOARD = { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }
const NEW_VISITOR = { to: '/check-in', label: 'Check In', icon: UserPlus, end: false }
const VISITORS = { to: '/visitors', label: 'Visitors', icon: Users, end: false }
const ADMINISTRATION = { to: '/admin', label: 'Administration', icon: Settings, end: false }

/** Reception checks visitors in and out; administrators view visitors and run the administration area. */
const RECEPTION_NAV = [DASHBOARD, NEW_VISITOR, VISITORS]
const ADMIN_NAV = [DASHBOARD, VISITORS, ADMINISTRATION]

export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const nav = user?.role === 'ADMIN' ? ADMIN_NAV : RECEPTION_NAV

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 bg-navy-800 text-white shadow-md">
        <div className="mx-auto flex h-[72px] max-w-[1400px] items-center gap-6 px-6">
          <NavLink to="/" className="flex min-w-0 items-center gap-3.5">
            <Emblem className="h-12 w-auto shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[15px] font-semibold tracking-tight">
                <span className="hidden xl:inline">Commission to Investigate Allegations of Bribery or Corruption</span>
                <span className="xl:hidden">CIABOC</span>
              </p>
              <p className="mt-0.5 text-xs font-medium uppercase tracking-[0.14em] text-gold-400">Visitor Management System</p>
            </div>
          </NavLink>

          <nav className="ml-auto flex h-full items-stretch" aria-label="Main">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-2 px-4 text-sm font-medium transition-colors',
                    isActive ? 'text-white' : 'text-white/70 hover:text-white',
                    isActive && 'after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t after:bg-gold-500',
                  )
                }
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3 border-l border-white/15 pl-5">
            <NavLink
              to="/account"
              title="My account — change password"
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-white/10',
                  isActive && 'bg-white/10',
                )
              }
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-500/20 text-gold-400">
                <UserRound className="h-4 w-4" />
              </span>
              <span className="hidden text-right leading-tight lg:block">
                <span className="block text-sm font-medium">{user?.fullName}</span>
                <span className="block text-xs text-white/60">{user?.role === 'ADMIN' ? 'Administrator' : 'Reception'} · My account</span>
              </span>
            </NavLink>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm font-medium text-white/90 transition-colors hover:border-gold-500 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
        <div className="h-[3px] bg-gold-500" />
      </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">
        <Outlet />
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
