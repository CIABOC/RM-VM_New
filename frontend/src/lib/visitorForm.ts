import type { Gender, VisitorUpdateRequest } from '../api/types'
import { EMAIL_PATTERN, ID_PATTERN, NAME_PATTERN, normalizeId, normalizePhone, PHONE_PATTERN } from './validation'

/** Select value meaning "Other – type it manually". */
export const OTHER = 'OTHER'

/** The visitor's personal and visit details as typed in a form (check-in and edit). */
export interface VisitorDetailsForm {
  identificationNumber: string
  fullName: string
  address: string
  phoneNumber: string
  email: string
  gender: Gender | ''
  categoryId: string
  /** Typed purpose when the category is "Other". */
  categoryOther: string
  /** A department id, OTHER (typed manually) or '' (not given). */
  departmentId: string
  departmentOther: string
  /** A person id, OTHER (typed manually) or '' (not given). */
  personToMeetId: string
  personToMeetOther: string
}

export type FormErrors = Record<string, string>

/** Client-side checks; the backend repeats them. */
export function validateVisitorDetails(form: VisitorDetailsForm, purposeNeedsDetails: boolean): FormErrors {
  const e: FormErrors = {}
  const id = normalizeId(form.identificationNumber)
  if (!id) e.identificationNumber = 'NIC / Passport number is required'
  else if (!ID_PATTERN.test(id)) e.identificationNumber = 'Enter a valid NIC (e.g. 199012345678 or 901234567V) or passport number'

  if (!form.fullName.trim()) e.fullName = 'Visitor full name is required'
  else if (!NAME_PATTERN.test(form.fullName.trim())) e.fullName = 'Use letters, spaces, dots, hyphens and apostrophes only'

  if (!form.address.trim()) e.address = 'Residential address is required'

  const phone = normalizePhone(form.phoneNumber)
  if (!phone) e.phoneNumber = 'Phone number is required'
  else if (!PHONE_PATTERN.test(phone)) e.phoneNumber = 'Enter a valid phone number, e.g. 0771234567 or +94771234567'

  if (form.email.trim() && !EMAIL_PATTERN.test(form.email.trim())) e.email = 'Enter a valid email address'
  if (!form.gender) e.gender = 'Select the gender'
  if (!form.categoryId) e.categoryId = 'Select the purpose of visit'
  else if (purposeNeedsDetails && !form.categoryOther.trim()) e.categoryOther = 'Type the purpose of the visit'
  // Department and person to meet are optional, but "Other" needs the typed value.
  if (form.departmentId === OTHER && !form.departmentOther.trim()) e.departmentOther = 'Type the department name'
  if (form.personToMeetId === OTHER && !form.personToMeetOther.trim()) e.personToMeetOther = 'Type the name of the person to meet'
  return e
}

/** The details part of the request body, cleaned up. Call only when validation passed. */
export function toDetailsPayload(form: VisitorDetailsForm, purposeNeedsDetails: boolean): VisitorUpdateRequest {
  return {
    identificationNumber: normalizeId(form.identificationNumber),
    fullName: form.fullName.trim(),
    address: form.address.trim(),
    phoneNumber: normalizePhone(form.phoneNumber),
    email: form.email.trim() || null,
    gender: form.gender as Gender,
    categoryId: Number(form.categoryId),
    categoryOther: purposeNeedsDetails ? form.categoryOther.trim() : null,
    departmentId: form.departmentId && form.departmentId !== OTHER ? Number(form.departmentId) : null,
    departmentOther: form.departmentId === OTHER ? form.departmentOther.trim() : null,
    personToMeetId: form.personToMeetId && form.personToMeetId !== OTHER ? Number(form.personToMeetId) : null,
    personToMeetOther: form.personToMeetId === OTHER ? form.personToMeetOther.trim() : null,
  }
}
