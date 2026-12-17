import { describe, expect, it } from 'vitest'
import type { Role } from '../api/types'
import {
  canManageCompanyVehicles,
  canUseModule,
  homeFor,
  vehicleNavFor,
} from './access'

describe('module access', () => {
  it.each<[Role, boolean, boolean]>([
    ['ADMIN', true, true],
    ['RECEPTIONIST', true, false],
    ['VEHICLE_MANAGER', false, true],
  ])('%s: visitor %s, vehicle %s', (role, visitor, vehicle) => {
    expect(canUseModule(role, 'VISITOR')).toBe(visitor)
    expect(canUseModule(role, 'VEHICLE')).toBe(vehicle)
  })

  it('refuses a missing role', () => {
    expect(canUseModule(null, 'VISITOR')).toBe(false)
    expect(canUseModule(undefined, 'VEHICLE')).toBe(false)
  })

  it('lets only administrators change the company vehicle list', () => {
    expect(canManageCompanyVehicles('ADMIN')).toBe(true)
    expect(canManageCompanyVehicles('VEHICLE_MANAGER')).toBe(false)
    expect(canManageCompanyVehicles('RECEPTIONIST')).toBe(false)
  })
})

describe('redirects', () => {
  it('sends each role to its own system after sign-in', () => {
    expect(homeFor('VEHICLE_MANAGER', 'VEHICLE')).toBe('/vehicles/dashboard')
    expect(homeFor('VEHICLE_MANAGER', 'VISITOR')).toBe('/vehicles/dashboard')
    expect(homeFor('RECEPTIONIST', 'VEHICLE')).toBe('/')
    expect(homeFor('RECEPTIONIST')).toBe('/')
    expect(homeFor('ADMIN', 'VEHICLE')).toBe('/vehicles/dashboard')
    expect(homeFor('ADMIN', 'VISITOR')).toBe('/')
  })
})

describe('vehicle navigation', () => {
  const labels = (role: Role) => vehicleNavFor(role).map((n) => n.label)

  it('gives vehicle managers the gate pages only', () => {
    expect(labels('VEHICLE_MANAGER')).toEqual(['Dashboard', 'Check In', 'Check Out', 'History'])
  })

  it('gives administrators the history and Administration, but not check-in or check-out (like reception)', () => {
    expect(labels('ADMIN')).toEqual(['Dashboard', 'History', 'Administration'])
  })

  it('gives receptionists nothing', () => {
    expect(vehicleNavFor('RECEPTIONIST')).toEqual([])
  })
})
