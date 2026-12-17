import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Role, User } from '../api/types'
import { AppRoutes } from '../App'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/Toast'
import { api, EMPTY_DASHBOARD, httpError } from './apiMock'

export function userWith(role: Role): User {
  return { id: 7, username: role.toLowerCase(), fullName: `Test ${role}`, role }
}

/** Starts the app at `path`, signed in as `role` (or signed out). */
export function renderApp(path: string, role: Role | null) {
  api.currentUser = role ? userWith(role) : null
  api.authApi.me.mockImplementation(async () => {
    if (!api.currentUser) throw httpError(401)
    return api.currentUser
  })
  api.vehicleApi.dashboard.mockResolvedValue(EMPTY_DASHBOARD)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}
