export type Role = 'ADMIN' | 'RECEPTIONIST'
export type Gender = 'MALE' | 'FEMALE'
export type VisitorStatus = 'INSIDE' | 'CHECKED_OUT'
export type CustodyStatus = 'PENDING_RELEASE' | 'RELEASED'
export type VisitorCustodyStatus = 'NOT_REQUIRED' | 'PENDING_RELEASE' | 'RELEASED'

export interface User {
  id: number
  username: string
  fullName: string
  role: Role
}

export interface DashboardStatistics {
  date: string
  serverTime: string
  checkedInToday: number
  currentlyInside: number
  checkedOutToday: number
  itemsInCustody: number
}

export interface Department {
  id: number
  departmentName: string
}

export interface Category {
  id: number
  categoryName: string
  /** True for "Other": the purpose must be typed manually. */
  requiresDetails: boolean
}

export interface PersonToMeet {
  id: number
  fullName: string
  designation: string | null
  departmentId: number
}

export interface CustodyItemInput {
  itemName: string
  itemDescription: string
  tokenNumber: string
  quantity: number
}

export interface VisitorRegistrationRequest {
  fullName: string
  identificationNumber: string
  address: string
  dateOfBirth: string | null
  phoneNumber: string
  email: string | null
  gender: Gender
  categoryId: number
  categoryOther: string | null
  departmentId: number | null
  departmentOther: string | null
  personToMeetId: number | null
  personToMeetOther: string | null
  custodyItems: CustodyItemInput[]
  idCardFront: ImageUpload | null
  idCardBack: ImageUpload | null
}

/** Correction of a visit's personal and visit details (PUT /visitors/{id}). */
export type VisitorUpdateRequest = Omit<
  VisitorRegistrationRequest,
  'dateOfBirth' | 'custodyItems' | 'idCardFront' | 'idCardBack'
>

/** Image sent inline: base64 without the data-URL prefix. */
export interface ImageUpload {
  contentType: string
  data: string
}

export type IdCardSide = 'front' | 'back'

export interface Custody {
  id: number
  custodyReference: string
  visitorId: number
  itemName: string
  itemDescription: string | null
  tokenNumber: string | null
  quantity: number
  collectionTime: string
  releaseTime: string | null
  status: CustodyStatus
  collectedBy: string
  releasedBy: string | null
}

export interface VisitorDetail {
  id: number
  visitorReference: string
  fullName: string
  identificationNumber: string
  address: string
  dateOfBirth: string | null
  phoneNumber: string
  email: string | null
  gender: Gender
  categoryId: number
  categoryName: string
  /** Category name, or the purpose typed under "Other". */
  purpose: string
  /** Null when the department was typed manually or not given. */
  departmentId: number | null
  /** Listed or typed department; null when not given. */
  departmentName: string | null
  personToMeetId: number | null
  /** Listed or typed person; null when not given. */
  personToMeetName: string | null
  personToMeetDesignation: string | null
  checkInTime: string
  checkOutTime: string | null
  status: VisitorStatus
  custodyStatus: VisitorCustodyStatus
  checkedInBy: string
  checkedOutBy: string | null
  custodyItems: Custody[]
  /** Whether identity card images are on file (fetched separately; each view is audited). */
  idCardFront: boolean
  idCardBack: boolean
}

export interface VisitorSummary {
  id: number
  visitorReference: string
  identificationNumberMasked: string
  fullName: string
  departmentName: string | null
  personToMeetName: string | null
  checkInTime: string
  checkOutTime: string | null
  status: VisitorStatus
  custodyStatus: VisitorCustodyStatus
  pendingCustodyCount: number
}

export interface ActiveVisit {
  id: number
  visitorReference: string
  checkInTime: string
}

export interface VisitorLookup {
  found: boolean
  fullName: string | null
  address: string | null
  dateOfBirth: string | null
  phoneNumber: string | null
  email: string | null
  gender: Gender | null
  lastVisitTime: string | null
  activeVisit: ActiveVisit | null
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface VisitorQuery {
  q?: string
  date?: string
  status?: VisitorStatus | ''
  departmentId?: number | ''
  page?: number
  size?: number
}

/** "Quick add" suggestion in the device custody section of the check-in form. */
export interface CustodyItemPreset {
  id: number
  itemName: string
}

// ------------------------------------------------------------------ administration

export interface AdminUser {
  id: number
  username: string
  fullName: string
  role: Role
  enabled: boolean
  createdAt: string
  updatedAt: string | null
}

export interface UserCreateRequest {
  username: string
  fullName: string
  role: Role
  password: string
  enabled: boolean
}

export interface UserUpdateRequest {
  username: string
  fullName: string
  role: Role
  enabled: boolean
}

export interface AdminCategory {
  id: number
  categoryName: string
  requiresDetails: boolean
  active: boolean
}

export interface AdminDepartment {
  id: number
  departmentName: string
  active: boolean
}

export interface AdminPerson {
  id: number
  fullName: string
  designation: string | null
  departmentId: number
  departmentName: string
  departmentActive: boolean
  active: boolean
}

export interface AdminCustodyItem {
  id: number
  itemName: string
  active: boolean
}
