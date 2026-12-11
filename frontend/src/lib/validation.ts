import type { Gender } from '../api/types'

/** Mirrors the backend normalisation so the same document always matches. */
export function normalizeId(raw: string): string {
  return raw.trim().replace(/[\s\-/]/g, '').toUpperCase()
}

export const ID_PATTERN = /^[A-Z0-9]{5,20}$/
export const PHONE_PATTERN = /^\+?[0-9]{9,15}$/
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'-]*$/u

export function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s\-().]/g, '')
}

const NIC_MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/**
 * Decodes a Sri Lankan NIC (old 9 digits + V/X, or new 12 digits) into date of birth and gender.
 * The day-of-year counts February as 29 days in every year, and female numbers add 500.
 * Returns null when the number is not a NIC or does not decode to a real date.
 */
export function decodeNic(id: string): { dateOfBirth: string; gender: Gender } | null {
  let year: number
  let dayCode: number
  if (/^\d{9}[VX]$/.test(id)) {
    year = 1900 + Number(id.slice(0, 2))
    dayCode = Number(id.slice(2, 5))
  } else if (/^\d{12}$/.test(id)) {
    year = Number(id.slice(0, 4))
    dayCode = Number(id.slice(4, 7))
  } else {
    return null
  }
  const gender: Gender = dayCode > 500 ? 'FEMALE' : 'MALE'
  let day = dayCode > 500 ? dayCode - 500 : dayCode
  if (day < 1 || day > 366) return null
  let month = 0
  while (month < 12 && day > NIC_MONTH_DAYS[month]) {
    day -= NIC_MONTH_DAYS[month]
    month++
  }
  if (month >= 12) return null
  const date = new Date(year, month, day)
  if (date.getMonth() !== month || date > new Date() || year < 1900) return null
  const dateOfBirth = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return { dateOfBirth, gender }
}
