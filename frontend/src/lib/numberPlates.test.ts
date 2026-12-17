import { describe, expect, it } from 'vitest'
import { normalizePlate, plateError, plateKey } from './numberPlates'

describe('number plates', () => {
  it('normalises spacing, case and hyphens like the server', () => {
    expect(normalizePlate('  wp  cab - 1234 ')).toBe('WP CAB-1234')
    expect(plateKey('wp cab-1234')).toBe('WPCAB1234')
  })

  it('accepts common formats', () => {
    expect(plateError('WP CAB-1234')).toBeNull()
    expect(plateError('19-5678')).toBeNull()
    expect(plateError('car 5678')).toBeNull()
  })

  it('explains what is wrong', () => {
    expect(plateError('   ')).toBe('Enter the number plate')
    expect(plateError('WP#1234')).toMatch(/letters, digits/)
    expect(plateError('-AB')).toMatch(/letters, digits/)
    expect(plateError('A')).toMatch(/letters, digits/)
    expect(plateError('X'.repeat(21))).toBe('At most 20 characters')
  })
})
