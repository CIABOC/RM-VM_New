/**
 * Number plates, checked the same way as the server (RegistrationNumbers.java): shown upper case with
 * single spaces ("WP CAB-1234"); letters, digits, spaces and hyphens only.
 */

const PLATE = /^[A-Z0-9](?:[A-Z0-9 -]{0,18}[A-Z0-9])?$/

/** "  wp cab - 1234 " → "WP CAB-1234". */
export function normalizePlate(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, ' ').replace(/\s*-\s*/g, '-')
}

/** Letters and digits only: "WP CAB-1234" and "wp cab 1234" are the same vehicle. */
export function plateKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Error message for a typed number plate, or null when it is acceptable. */
export function plateError(raw: string): string | null {
  const plate = normalizePlate(raw)
  if (!plate) return 'Enter the number plate'
  if (plate.length > 20) return 'At most 20 characters'
  if (!PLATE.test(plate) || plateKey(plate).length < 2) return 'Use letters, digits, spaces and hyphens, e.g. WP CAB-1234'
  return null
}
