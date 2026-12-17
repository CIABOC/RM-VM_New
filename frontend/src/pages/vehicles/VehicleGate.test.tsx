import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CompanyVehicle, GateEntry } from '../../api/types'
import { api, httpError } from '../../test/apiMock'
import { renderApp } from '../../test/renderApp'

vi.mock('../../api/endpoints', async () => (await import('../../test/apiMock')).endpointsMock)

const VAN: CompanyVehicle = { id: 1, registrationNumber: 'WP CAB-1234', description: 'Office van', active: true }
const CAR: CompanyVehicle = { id: 2, registrationNumber: 'WP KA-5678', description: null, active: true }

function entry(over: Partial<GateEntry> = {}): GateEntry {
  return {
    id: 50, entryReference: 'VEH-20261216-0001', companyVehicleId: null, companyVehicle: false,
    registrationNumber: 'CAR 9999', description: null, note: null,
    checkInTime: '2026-12-16T04:00:00Z', checkedInBy: 'Test VEHICLE_MANAGER',
    checkOutTime: null, checkedOutBy: null, status: 'INSIDE', ...over,
  }
}

describe('vehicle check-in at the gate', () => {
  it('offers only company vehicles that are not already inside', async () => {
    api.vehicleApi.companyVehicles.mockResolvedValue([VAN, CAR])
    api.vehicleApi.inside.mockResolvedValue([entry({ companyVehicleId: 2, companyVehicle: true, registrationNumber: 'WP KA-5678' })])
    renderApp('/vehicles/check-in', 'VEHICLE_MANAGER')

    const select = await screen.findByLabelText(/Company vehicle/, { selector: 'select' })
    await waitFor(() => expect(within(select).getAllByRole('option')).toHaveLength(2))
    expect(within(select).getByRole('option', { name: 'WP CAB-1234 — Office van' })).toBeTruthy()
    expect(within(select).queryByRole('option', { name: /WP KA-5678/ })).toBeNull()
  })

  it('checks in a company vehicle chosen from the dropdown', async () => {
    api.vehicleApi.companyVehicles.mockResolvedValue([VAN])
    api.vehicleApi.checkIn.mockResolvedValue(entry({ companyVehicleId: 1, companyVehicle: true, registrationNumber: 'WP CAB-1234' }))
    const user = userEvent.setup()
    renderApp('/vehicles/check-in', 'VEHICLE_MANAGER')

    const select = await screen.findByLabelText(/Company vehicle/, { selector: 'select' })
    await screen.findByRole('option', { name: /WP CAB-1234/ })
    await user.click(screen.getByRole('button', { name: /Check in/ }))
    expect(await screen.findByText('Select the company vehicle')).toBeTruthy()
    expect(api.vehicleApi.checkIn).not.toHaveBeenCalled()

    await user.selectOptions(select, '1')
    await user.type(screen.getByLabelText(/Note/), '  Director  ')
    await user.click(screen.getByRole('button', { name: /Check in/ }))

    expect(api.vehicleApi.checkIn).toHaveBeenCalledWith({ companyVehicleId: 1, registrationNumber: null, note: 'Director' })
    expect(await screen.findByText(/WP CAB-1234 checked in at/)).toBeTruthy()
  })

  it('checks in any other vehicle by its typed number plate', async () => {
    api.vehicleApi.companyVehicles.mockResolvedValue([VAN])
    api.vehicleApi.checkIn.mockResolvedValue(entry({ registrationNumber: 'WP CAR-9999' }))
    const user = userEvent.setup()
    renderApp('/vehicles/check-in', 'VEHICLE_MANAGER')

    await user.click(await screen.findByRole('radio', { name: /Other vehicle/ }))
    const plate = screen.getByLabelText(/Number plate/)
    await user.type(plate, 'wp car $9999')
    await user.click(screen.getByRole('button', { name: /Check in/ }))
    expect(await screen.findByText(/Use letters, digits, spaces and hyphens/)).toBeTruthy()
    expect(api.vehicleApi.checkIn).not.toHaveBeenCalled()

    await user.clear(plate)
    await user.type(plate, '  wp  car - 9999 ')
    await user.click(screen.getByRole('button', { name: /Check in/ }))
    expect(api.vehicleApi.checkIn).toHaveBeenCalledWith({ companyVehicleId: null, registrationNumber: 'WP CAR-9999', note: null })
  })

  it('switches to the number plate when there are no company vehicles', async () => {
    api.vehicleApi.companyVehicles.mockResolvedValue([])
    renderApp('/vehicles/check-in', 'VEHICLE_MANAGER')
    expect(await screen.findByLabelText(/Number plate/)).toBeTruthy()
  })

  it('shows the server refusal when the vehicle is already inside', async () => {
    api.vehicleApi.companyVehicles.mockResolvedValue([])
    api.vehicleApi.checkIn.mockRejectedValue(httpError(409, {
      code: 'VEHICLE_ALREADY_INSIDE', message: 'CAR 1 is already inside. Check it out before checking it in again.',
    }))
    const user = userEvent.setup()
    renderApp('/vehicles/check-in', 'VEHICLE_MANAGER')

    await user.type(await screen.findByLabelText(/Number plate/), 'CAR 1')
    await user.click(screen.getByRole('button', { name: /Check in/ }))
    expect(await screen.findByText('CAR 1 is already inside. Check it out before checking it in again.')).toBeTruthy()
  })
})

describe('vehicle check-out at the gate', () => {
  it('checks a vehicle out after confirmation and removes it from the list', async () => {
    api.vehicleApi.inside.mockResolvedValue([entry(), entry({ id: 51, registrationNumber: 'WP CAB-1234', companyVehicle: true })])
    api.vehicleApi.checkOut.mockResolvedValue(entry({ status: 'CHECKED_OUT', checkOutTime: '2026-12-16T06:00:00Z', checkedOutBy: 'Test' }))
    const user = userEvent.setup()
    renderApp('/vehicles/check-out', 'VEHICLE_MANAGER')

    await user.click(await screen.findByRole('button', { name: 'Check out CAR 9999' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('CAR 9999')).toBeTruthy()
    expect(api.vehicleApi.checkOut).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: /Check out/ }))
    expect(api.vehicleApi.checkOut).toHaveBeenCalledWith(50)
    expect(await screen.findByText(/CAR 9999 checked out at/)).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Check out CAR 9999' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Check out WP CAB-1234' })).toBeTruthy()
  })

  it('does nothing when the confirmation is cancelled', async () => {
    api.vehicleApi.inside.mockResolvedValue([entry()])
    const user = userEvent.setup()
    renderApp('/vehicles/check-out', 'VEHICLE_MANAGER')

    await user.click(await screen.findByRole('button', { name: 'Check out CAR 9999' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.vehicleApi.checkOut).not.toHaveBeenCalled()
  })

  it('finds a vehicle inside by its number plate, however it is typed', async () => {
    api.vehicleApi.inside.mockResolvedValue([entry(), entry({ id: 51, registrationNumber: 'WP CAB-1234' })])
    const user = userEvent.setup()
    renderApp('/vehicles/check-out', 'VEHICLE_MANAGER')

    await user.type(await screen.findByPlaceholderText(/Search number plate/), 'cab1234')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Check out CAR 9999' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Check out WP CAB-1234' })).toBeTruthy()
  })
})
