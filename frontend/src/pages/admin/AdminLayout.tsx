import { Briefcase, Building2, Package, Settings, UserCog, UserRound, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { cn } from '../../components/ui'

export interface AdminTab {
  to: string
  label: string
  icon: LucideIcon
}

const TABS: AdminTab[] = [
  { to: '/admin/users', label: 'User Accounts', icon: UserCog },
  { to: '/admin/purposes', label: 'Purposes of Visit', icon: Briefcase },
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
  { to: '/admin/persons', label: 'Persons to Meet', icon: UserRound },
  { to: '/admin/custody-items', label: 'Custody Items', icon: Package },
]

/** Administration area: user accounts and the check-in form's dropdown data. */
export function AdminLayout() {
  return (
    <AdminTabsLayout
      tabs={TABS}
      intro="Manage staff sign-in accounts and the options offered on the visitor check-in form. Every change is recorded in the audit log."
    />
  )
}

/** Heading, a row of section tabs and the selected section: shared by both systems' administration areas. */
export function AdminTabsLayout({ tabs, intro }: { tabs: AdminTab[]; intro: ReactNode }) {
  return (
    <div>
      <div className="mb-6">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-600">
          <Settings className="h-3.5 w-3.5" /> Administration
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">System Administration</h1>
        <p className="mt-1 text-sm text-muted">{intro}</p>
      </div>

      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line" aria-label="Administration sections">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                '-mb-px flex shrink-0 items-center gap-2 border-b-[3px] px-4 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'border-gold-500 text-navy-900' : 'border-transparent text-muted hover:text-navy-800',
              )
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  )
}
