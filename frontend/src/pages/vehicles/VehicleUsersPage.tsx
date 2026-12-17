import { UsersAdminPage } from '../admin/UsersAdminPage'

/** Administrators manage the Vehicle Manager accounts (same accounts, rules and audit as every user). */
export function VehicleUsersPage() {
  return (
    <UsersAdminPage
      roles={['VEHICLE_MANAGER']}
      title="Vehicle manager accounts"
      description="Vehicle managers sign in at the Vehicle Management sign-in page and cannot open the Visitor Management System. Other accounts are managed under Administration in the Visitor Management System."
    />
  )
}
