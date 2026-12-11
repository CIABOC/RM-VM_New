import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute } from './auth/AdminRoute'
import { AuthProvider } from './auth/AuthContext'
import { ReceptionRoute } from './auth/ReceptionRoute'
import { AccountPage } from './pages/AccountPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import {
  CustodyItemsAdminPage,
  DepartmentsAdminPage,
  PersonsAdminPage,
  PurposesAdminPage,
} from './pages/admin/ReferenceDataPages'
import { UsersAdminPage } from './pages/admin/UsersAdminPage'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/Toast'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterVisitorPage } from './pages/RegisterVisitorPage'
import { VisitorsPage } from './pages/VisitorsPage'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
