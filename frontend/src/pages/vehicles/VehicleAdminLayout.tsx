import { CarFront, UserCog } from 'lucide-react'
import { AdminTabsLayout, type AdminTab } from '../admin/AdminLayout'

const TABS: AdminTab[] = [
  { to: '/vehicles/admin/company-vehicles', label: 'Company Vehicles', icon: CarFront },
  { to: '/vehicles/admin/users', label: 'Vehicle Users', icon: UserCog },
]

/** Vehicle Management administration (administrators only), laid out like the Visitor Management one. */
export function VehicleAdminLayout() {
  return (
    <AdminTabsLayout
      tabs={TABS}
      intro="Manage the company vehicles in the check-in dropdown and the vehicle manager sign-in accounts. Every change is recorded in the audit log."
    />
  )
}
