import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute } from './auth/AdminRoute'
import { AuthProvider } from './auth/AuthContext'
import { ModuleRoute } from './auth/ModuleRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { ReceptionRoute } from './auth/ReceptionRoute'
import { RoleRoute } from './auth/RoleRoute'
import { VehicleManagerRoute } from './auth/VehicleManagerRoute'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/Toast'
import { VehicleShell } from './components/vehicles/VehicleShell'
import { VEHICLE_HOME } from './lib/access'
import { AccountPage } from './pages/AccountPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import {
  CustodyItemsAdminPage,
  DepartmentsAdminPage,
  PersonsAdminPage,
  PurposesAdminPage,
} from './pages/admin/ReferenceDataPages'
import { UsersAdminPage } from './pages/admin/UsersAdminPage'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterVisitorPage } from './pages/RegisterVisitorPage'
import { VisitorsPage } from './pages/VisitorsPage'

// Vehicle Management pages load on first use, so the Visitor Management bundle stays small.
const VehicleDashboardPage = lazy(() => import('./pages/vehicles/VehicleDashboardPage').then((m) => ({ default: m.VehicleDashboardPage })))
const VehicleCheckOutPage = lazy(() => import('./pages/vehicles/VehicleCheckOutPage').then((m) => ({ default: m.VehicleCheckOutPage })))
const VehicleCheckInPage = lazy(() => import('./pages/vehicles/VehicleCheckInPage').then((m) => ({ default: m.VehicleCheckInPage })))
const VehicleHistoryPage = lazy(() => import('./pages/vehicles/VehicleHistoryPage').then((m) => ({ default: m.VehicleHistoryPage })))
const VehicleAdminLayout = lazy(() => import('./pages/vehicles/VehicleAdminLayout').then((m) => ({ default: m.VehicleAdminLayout })))
const CompanyVehiclesPage = lazy(() => import('./pages/vehicles/CompanyVehiclesPage').then((m) => ({ default: m.CompanyVehiclesPage })))
const VehicleUsersPage = lazy(() => import('./pages/vehicles/VehicleUsersPage').then((m) => ({ default: m.VehicleUsersPage })))

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

/**
 * Two systems, one sign-in. Visitor Management (/, /visitors, /admin, ...) is for administrators and
 * receptionists; Vehicle Management (/vehicles/*) for administrators and vehicle managers. The backend
 * enforces the same split on every API call.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        {/* Visitor Management System */}
        <Route element={<ModuleRoute module="VISITOR" />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route element={<ReceptionRoute />}>
              <Route path="check-in" element={<RegisterVisitorPage />} />
              {/* Old address, kept so existing bookmarks still work. */}
              <Route path="register" element={<Navigate to="/check-in" replace />} />
            </Route>
            <Route path="visitors" element={<VisitorsPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="admin" element={<AdminRoute />}>
              <Route element={<AdminLayout />}>
                <Route index element={<Navigate to="users" replace />} />
                <Route path="users" element={<UsersAdminPage />} />
                <Route path="purposes" element={<PurposesAdminPage />} />
                <Route path="departments" element={<DepartmentsAdminPage />} />
                <Route path="persons" element={<PersonsAdminPage />} />
                <Route path="custody-items" element={<CustodyItemsAdminPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        {/* Vehicle Management System */}
        <Route path="vehicles" element={<ModuleRoute module="VEHICLE" />}>
          <Route element={<VehicleShell />}>
            <Route index element={<Navigate to={VEHICLE_HOME} replace />} />
            <Route path="dashboard" element={<VehicleDashboardPage />} />
            <Route element={<VehicleManagerRoute />}>
              <Route path="check-in" element={<VehicleCheckInPage />} />
              <Route path="check-out" element={<VehicleCheckOutPage />} />
            </Route>
            <Route path="history" element={<VehicleHistoryPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route element={<RoleRoute roles={['ADMIN']} homePath={VEHICLE_HOME} title="Administrators only"
              message="Only administrators can change the company vehicle list and vehicle user accounts." />}>
              <Route path="admin" element={<VehicleAdminLayout />}>
                <Route index element={<Navigate to="company-vehicles" replace />} />
                <Route path="company-vehicles" element={<CompanyVehiclesPage />} />
                <Route path="users" element={<VehicleUsersPage />} />
              </Route>
              {/* Earlier addresses of the two sections */}
              <Route path="company-vehicles" element={<Navigate to="/vehicles/admin/company-vehicles" replace />} />
              <Route path="users" element={<Navigate to="/vehicles/admin/users" replace />} />
            </Route>
            <Route path="*" element={<Navigate to={VEHICLE_HOME} replace />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
