import { vi } from 'vitest'
import type { GateDashboard, User } from '../api/types'

/**
 * Stand-in for src/api/endpoints: every call the pages make resolves with empty data. Installed in a
 * test file with
 *   vi.mock('../api/endpoints', async () => (await import('../test/apiMock')).endpointsMock)
 * This module imports nothing from the application, so the mock can load before it.
 */
export const api = (() => {
  const empty = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }
  return {
    currentUser: null as User | null,
    authApi: {
      csrf: vi.fn(async () => undefined),
      me: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(async () => undefined),
      changePassword: vi.fn(async () => undefined),
    },
    vehicleApi: {
      companyVehicles: vi.fn(async (): Promise<unknown[]> => []),
      dashboard: vi.fn(),
      inside: vi.fn(async (): Promise<unknown[]> => []),
      history: vi.fn(async () => empty),
      checkIn: vi.fn(),
      checkOut: vi.fn(),
    },
    lookupApi: {
      departments: vi.fn(async () => [{ id: 3, departmentName: 'Legal Division' }]),
      categories: vi.fn(async (): Promise<unknown[]> => []),
      personsToMeet: vi.fn(async (): Promise<unknown[]> => []),
      custodyItems: vi.fn(async (): Promise<unknown[]> => []),
    },
    dashboardApi: {
      statistics: vi.fn(async () => ({
        date: '2026-12-16', serverTime: '2026-12-16T04:00:00Z', checkedInToday: 0, currentlyInside: 0, checkedOutToday: 0, itemsInCustody: 0,
      })),
    },
    visitorApi: { list: vi.fn(async () => empty) },
    custodyApi: {},
    adminApi: {
      users: { list: vi.fn(async (): Promise<unknown[]> => []) },
      companyVehicles: { list: vi.fn(async (): Promise<unknown[]> => []), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
      visitors: {},
    },
  }
})()

export const endpointsMock = {
  authApi: api.authApi,
  vehicleApi: api.vehicleApi,
  lookupApi: api.lookupApi,
  dashboardApi: api.dashboardApi,
  visitorApi: api.visitorApi,
  custodyApi: api.custodyApi,
  adminApi: api.adminApi,
}

export const EMPTY_DASHBOARD: GateDashboard = {
  date: '2026-12-16',
  serverTime: '2026-12-16T04:00:00Z',
  insideNow: 0,
  companyVehiclesInside: 0,
  otherVehiclesInside: 0,
  checkedInToday: 0,
  checkedOutToday: 0,
  inside: [],
  recentCheckIns: [],
  recentCheckOuts: [],
}

/** An Axios-shaped error, as toApiError expects. */
export function httpError(status: number, body: Record<string, unknown> = {}) {
  return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status, data: body } })
}

