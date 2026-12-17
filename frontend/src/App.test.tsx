import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { api, httpError } from './test/apiMock'
import { renderApp, userWith } from './test/renderApp'

vi.mock('./api/endpoints', async () => (await import('./test/apiMock')).endpointsMock)

const vehicleNav = () => screen.findByRole('navigation', { name: 'Vehicle management' })
const navLabels = async () => within(await vehicleNav()).getAllByRole('link').map((a) => a.getAttribute('title'))

describe('the one sign-in page', () => {
  const signIn = async (username: string) => {
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Username'), username)
    await user.type(screen.getByLabelText('Password'), 'Secret123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
  }

  it.each(['/vehicles/check-out', '/visitors'])('sends a signed-out user opening %s to /login', async (path) => {
    renderApp(path, null)
    expect(await screen.findByText('Visitor & Vehicle Management')).toBeTruthy()
    expect(screen.getByText('Authorised reception staff, gate officers and administrators only.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /sign-in/i })).toBeNull()
  })

  it('signs a receptionist in and opens visitor management', async () => {
    api.authApi.login.mockImplementation(async () => userWith('RECEPTIONIST'))
    renderApp('/login', null)
    await signIn('reception')
    expect(api.authApi.login).toHaveBeenCalledWith('reception', 'Secret123')
    expect(await screen.findByText('Welcome to the CIABOC Visitor Management System.')).toBeTruthy()
  })

  it('signs a gate officer in and opens the vehicle dashboard', async () => {
    api.authApi.login.mockImplementation(async () => userWith('VEHICLE_MANAGER'))
    renderApp('/login', null)
    await signIn('gate.officer')
    expect(api.authApi.login).toHaveBeenCalledWith('gate.officer', 'Secret123')
    expect(await screen.findByText('Welcome to the CIABOC Vehicle Management System.')).toBeTruthy()
  })

  it('signs an administrator in and opens visitor management', async () => {
    api.authApi.login.mockImplementation(async () => userWith('ADMIN'))
    renderApp('/login', null)
    await signIn('admin')
    expect(await screen.findByText('Welcome to the CIABOC Visitor Management System.')).toBeTruthy()
  })

  it('shows the error and clears the password when sign-in fails', async () => {
    api.authApi.login.mockRejectedValue(httpError(401, { message: 'Bad credentials' }))
    renderApp('/login', null)
    await signIn('someone')
    expect(await screen.findByText('Invalid username or password.')).toBeTruthy()
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  })
})

describe('navigation by role', () => {
  it('shows vehicle managers the gate menu', async () => {
    renderApp('/vehicles/dashboard', 'VEHICLE_MANAGER')
    expect(await navLabels()).toEqual(['Dashboard', 'Check In', 'Check Out', 'History'])
  })

  it('shows administrators Dashboard, History, Administration and a way back to visitor management', async () => {
    renderApp('/vehicles/dashboard', 'ADMIN')
    expect(await navLabels()).toEqual([
      'Dashboard', 'History', 'Administration',
      'Switch to the Visitor Management System',
    ])
  })

  it('offers administrators the vehicle system from visitor management, but not receptionists', async () => {
    renderApp('/', 'ADMIN')
    expect(await screen.findByRole('link', { name: /Vehicle Management/ })).toBeTruthy()
  })

  it('does not offer the vehicle system to receptionists', async () => {
    renderApp('/', 'RECEPTIONIST')
    await screen.findByText('Welcome to the CIABOC Visitor Management System.')
    expect(screen.queryByRole('link', { name: /Vehicle Management/ })).toBeNull()
  })
})

describe('vehicle dashboard by role', () => {
  const cardTitles = async () => {
    await screen.findByText('Welcome to the CIABOC Vehicle Management System.')
    return screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).slice(0, 2)
  }

  it('gives administrators the Administration and Gate History cards, like the reception admin dashboard', async () => {
    renderApp('/vehicles/dashboard', 'ADMIN')
    expect(await cardTitles()).toEqual(['Administration', 'Gate History'])
    expect(screen.getByRole('link', { name: /Administration.*Open administration/ }).getAttribute('href')).toBe('/vehicles/admin')
  })

  it('gives vehicle managers the Check In and Check Out cards', async () => {
    renderApp('/vehicles/dashboard', 'VEHICLE_MANAGER')
    expect(await cardTitles()).toEqual(['Check In', 'Check Out'])
  })
})

describe('unauthorised access', () => {
  it('keeps vehicle managers out of visitor management', async () => {
    renderApp('/visitors', 'VEHICLE_MANAGER')
    expect(await screen.findByText('Welcome to the CIABOC Vehicle Management System.')).toBeTruthy()
    expect(api.visitorApi.list).not.toHaveBeenCalled()
  })

  it('keeps receptionists out of vehicle management', async () => {
    renderApp('/vehicles/check-in', 'RECEPTIONIST')
    expect(await screen.findByText('Welcome to the CIABOC Visitor Management System.')).toBeTruthy()
    expect(api.vehicleApi.companyVehicles).not.toHaveBeenCalled()
  })

  it('keeps vehicle managers from changing the company vehicle list', async () => {
    renderApp('/vehicles/admin/company-vehicles', 'VEHICLE_MANAGER')
    expect(await screen.findByText('Administrators only')).toBeTruthy()
    expect(api.adminApi.companyVehicles.list).not.toHaveBeenCalled()
  })

  it('keeps vehicle managers out of vehicle user accounts', async () => {
    renderApp('/vehicles/admin/users', 'VEHICLE_MANAGER')
    expect(await screen.findByText('Administrators only')).toBeTruthy()
    expect(api.adminApi.users.list).not.toHaveBeenCalled()
  })

  it.each(['/vehicles/check-in', '/vehicles/check-out'])('sends administrators from %s back to the dashboard, as reception does', async (path) => {
    renderApp(path, 'ADMIN')
    expect(await screen.findByText('Welcome to the CIABOC Vehicle Management System.')).toBeTruthy()
    expect(api.vehicleApi.companyVehicles).not.toHaveBeenCalled()
    expect(api.vehicleApi.inside).not.toHaveBeenCalled()
  })

  it('opens vehicle administration on the company vehicle list, with tabs like visitor administration', async () => {
    const user = userEvent.setup()
    renderApp('/vehicles/dashboard', 'ADMIN')
    await user.click(within(await vehicleNav()).getByRole('link', { name: /Administration/ }))
    expect(await screen.findByRole('heading', { name: 'System Administration' })).toBeTruthy()
    const tabs = screen.getByRole('navigation', { name: 'Administration sections' })
    expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual(['Company Vehicles', 'Vehicle Users'])
    await waitFor(() => expect(within(tabs).getByRole('link', { name: 'Company Vehicles' }).getAttribute('aria-current')).toBe('page'))
    expect(screen.getByRole('button', { name: /Add company vehicle/ })).toBeTruthy()
    await waitFor(() => expect(api.adminApi.companyVehicles.list).toHaveBeenCalled())
  })

  it('switches to the vehicle manager accounts tab', async () => {
    const user = userEvent.setup()
    renderApp('/vehicles/admin/company-vehicles', 'ADMIN')
    const tabs = await screen.findByRole('navigation', { name: 'Administration sections' })
    await user.click(within(tabs).getByRole('link', { name: 'Vehicle Users' }))
    expect(await screen.findByText('Vehicle manager accounts')).toBeTruthy()
    await waitFor(() => expect(api.adminApi.users.list).toHaveBeenCalled())
  })

  it('sends the earlier section addresses into vehicle administration', async () => {
    renderApp('/vehicles/company-vehicles', 'ADMIN')
    expect(await screen.findByRole('button', { name: /Add company vehicle/ })).toBeTruthy()
  })
})

describe('account button in the top bar', () => {
  it.each([
    ['RECEPTIONIST', '/', 'Reception'],
    ['VEHICLE_MANAGER', '/vehicles/dashboard', 'Gate Officer'],
    ['ADMIN', '/', 'Administration'],
    ['ADMIN', '/vehicles/dashboard', 'Administration'],
  ] as const)('shows %s on %s as one "%s" button, with Logout only inside its menu', async (role, path, label) => {
    const user = userEvent.setup()
    renderApp(path, role)
    const button = await screen.findByRole('button', { name: label })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menuitem', { name: /Logout/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Logout/ })).toBeNull()

    await user.click(button)
    const menu = screen.getByRole('menu')
    expect(within(menu).getByText(`Test ${role}`)).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: /My account/ })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: /Logout/ })).toBeTruthy()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('signs out from the menu and returns to the sign-in page', async () => {
    const user = userEvent.setup()
    renderApp('/vehicles/dashboard', 'VEHICLE_MANAGER')
    await user.click(await screen.findByRole('button', { name: 'Gate Officer' }))
    await user.click(screen.getByRole('menuitem', { name: /Logout/ }))
    await waitFor(() => expect(api.authApi.logout).toHaveBeenCalled())
    expect(await screen.findByText('Authorised reception staff, gate officers and administrators only.')).toBeTruthy()
  })

  it('opens My account from the menu', async () => {
    const user = userEvent.setup()
    renderApp('/', 'RECEPTIONIST')
    await user.click(await screen.findByRole('button', { name: 'Reception' }))
    await user.click(screen.getByRole('menuitem', { name: /My account/ }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(await screen.findByRole('heading', { name: /My account/i })).toBeTruthy()
  })
})
