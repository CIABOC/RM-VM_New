import { api } from './client'
import type {
  AdminCategory,
  AdminCustodyItem,
  AdminDepartment,
  AdminPerson,
  AdminUser,
  CompanyVehicle,
  CompanyVehicleRequest,
  Category,
  Custody,
  CustodyItemPreset,
  DashboardStatistics,
  Department,
  GateCheckInRequest,
  GateDashboard,
  GateEntry,
  GateEntryQuery,
  IdCardSide,
  Page,
  PersonToMeet,
  User,
  UserCreateRequest,
  UserUpdateRequest,
  VisitorDetail,
  VisitorLookup,
  VisitorQuery,
  VisitorRegistrationRequest,
  VisitorSummary,
  VisitorUpdateRequest,
} from './types'

export const authApi = {
  csrf: () => api.get('/auth/csrf'),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
  /** One sign-in for both systems; the page opened afterwards depends on the role. */
  login: (username: string, password: string) =>
    api.post<User>('/auth/login', { username, password }).then((r) => r.data),
  logout: () => api.post('/auth/logout'),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/password', { currentPassword, newPassword }).then(() => undefined),
}

export const dashboardApi = {
  statistics: () => api.get<DashboardStatistics>('/dashboard/statistics').then((r) => r.data),
}

export const lookupApi = {
  departments: () => api.get<Department[]>('/departments').then((r) => r.data),
  categories: () => api.get<Category[]>('/categories').then((r) => r.data),
  personsToMeet: (departmentId?: number) =>
    api
      .get<PersonToMeet[]>('/persons-to-meet', { params: departmentId ? { departmentId } : undefined })
      .then((r) => r.data),
  custodyItems: () => api.get<CustodyItemPreset[]>('/custody-items').then((r) => r.data),
}

/** CRUD for one kind of reference data under /api/admin (lists include inactive rows). */
function referenceDataApi<T, Body>(path: string) {
  return {
    list: () => api.get<T[]>(`/admin/${path}`).then((r) => r.data),
    create: (body: Body) => api.post<T>(`/admin/${path}`, body).then((r) => r.data),
    update: (id: number, body: Body) => api.put<T>(`/admin/${path}/${id}`, body).then((r) => r.data),
    remove: (id: number) => api.delete(`/admin/${path}/${id}`).then(() => undefined),
  }
}

export const adminApi = {
  users: {
    list: () => api.get<AdminUser[]>('/admin/users').then((r) => r.data),
    create: (body: UserCreateRequest) => api.post<AdminUser>('/admin/users', body).then((r) => r.data),
    update: (id: number, body: UserUpdateRequest) => api.put<AdminUser>(`/admin/users/${id}`, body).then((r) => r.data),
    resetPassword: (id: number, password: string) =>
      api.post<AdminUser>(`/admin/users/${id}/password`, { password }).then((r) => r.data),
  },
  /** The company vehicles offered in the gate check-in dropdown (lists include inactive ones). */
  companyVehicles: referenceDataApi<CompanyVehicle, CompanyVehicleRequest>('company-vehicles'),
  visitors: {
    /** Permanent; refused while the visitor still has devices held at reception. */
    remove: (id: number, reason: string) => api.delete(`/admin/visitors/${id}`, { data: { reason } }).then(() => undefined),
  },
  categories: referenceDataApi<AdminCategory, Omit<AdminCategory, 'id'>>('categories'),
  departments: referenceDataApi<AdminDepartment, Omit<AdminDepartment, 'id'>>('departments'),
  persons: referenceDataApi<
    AdminPerson,
    { fullName: string; designation: string | null; departmentId: number; active: boolean }
  >('persons-to-meet'),
  custodyItems: referenceDataApi<AdminCustodyItem, Omit<AdminCustodyItem, 'id'>>('custody-items'),
}

function cleanParams(query: VisitorQuery | GateEntryQuery) {
  return Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
}

export const visitorApi = {
  register: (body: VisitorRegistrationRequest) => api.post<VisitorDetail>('/visitors', body).then((r) => r.data),
  list: (query: VisitorQuery, signal?: AbortSignal) =>
    api.get<Page<VisitorSummary>>('/visitors', { params: cleanParams(query), signal }).then((r) => r.data),
  get: (id: number) => api.get<VisitorDetail>(`/visitors/${id}`).then((r) => r.data),
  /** Corrects personal and visit details; reference, times, status and custody are unchanged. */
  update: (id: number, body: VisitorUpdateRequest) => api.put<VisitorDetail>(`/visitors/${id}`, body).then((r) => r.data),
  lookup: (identificationNumber: string, signal?: AbortSignal) =>
    api.get<VisitorLookup>('/visitors/lookup', { params: { identificationNumber }, signal }).then((r) => r.data),
  checkout: (id: number) => api.post<VisitorDetail>(`/visitors/${id}/checkout`).then((r) => r.data),
  /** Same-origin URL of an identity card image (the session cookie authorises it). */
  idCardUrl: (id: number, side: IdCardSide) => `/api/visitors/${id}/id-card/${side}`,
}

export const custodyApi = {
  forVisitor: (visitorId: number) => api.get<Custody[]>(`/custody/visitor/${visitorId}`).then((r) => r.data),
  add: (visitorId: number, itemName: string, itemDescription: string, tokenNumber: string, quantity: number) =>
    api.post<Custody>('/custody', { visitorId, itemName, itemDescription, tokenNumber, quantity }).then((r) => r.data),
  release: (id: number) => api.post<Custody>(`/custody/${id}/release`).then((r) => r.data),
}

/** Vehicle gate log: vehicles coming in (check-in) and going out (check-out) through the gate. */
export const vehicleApi = {
  /** Active company vehicles for the check-in dropdown. */
  companyVehicles: () => api.get<CompanyVehicle[]>('/vehicles/company-vehicles').then((r) => r.data),
  dashboard: () => api.get<GateDashboard>('/vehicles/gate/dashboard').then((r) => r.data),
  inside: () => api.get<GateEntry[]>('/vehicles/gate/inside').then((r) => r.data),
  history: (query: GateEntryQuery, signal?: AbortSignal) =>
    api.get<Page<GateEntry>>('/vehicles/gate/entries', { params: cleanParams(query), signal }).then((r) => r.data),
  checkIn: (body: GateCheckInRequest) => api.post<GateEntry>('/vehicles/gate/check-in', body).then((r) => r.data),
  checkOut: (id: number) => api.post<GateEntry>(`/vehicles/gate/entries/${id}/check-out`).then((r) => r.data),
}
