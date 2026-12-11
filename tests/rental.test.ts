import { describe, expect, it } from 'vitest'
import { hasAcceptedConflict, rentalDays, rentalPrice, validateRentalDates } from '../src/utils/rental'

describe('rental date and price rules', () => {
  it('counts same-day rentals as one billable day and includes both endpoints', () => {
    expect(rentalDays('2027-04-10', '2027-04-10')).toBe(1)
    expect(rentalDays('2027-04-10', '2027-04-12')).toBe(3)
  })

  it('rejects malformed, impossible, and reversed date ranges', () => {
    expect(rentalDays('2027-02-30', '2027-03-02')).toBe(0)
    expect(validateRentalDates('2027-04-12', '2027-04-10', { today: '2027-01-01' }).error).toBe('End date must be the same day or later.')
  })

  it('enforces the configured minimum and maximum rental duration', () => {
    expect(validateRentalDates('2027-04-10', '2027-04-10', { today: '2027-01-01', minDays: 2 }).error).toContain('2-day minimum')
    expect(validateRentalDates('2027-04-10', '2027-04-12', { today: '2027-01-01', maxDays: 2 }).error).toContain('up to 2 days')
    expect(validateRentalDates('2027-04-10', '2027-04-11', { today: '2027-01-01', minDays: 2, maxDays: 2 })).toEqual({ days: 2, error: '' })
  })

  it('keeps the deposit separate from the rental charge', () => {
    expect(rentalPrice(250, 1000, 2)).toEqual({ rentalCharge: 500, deposit: 1000, estimatedTotal: 1500 })
  })

  it('detects accepted date conflicts for the same item only', () => {
    const requests = [
      { id: 'old', listingId: 'camera', status: 'accepted' as const, startDate: '2027-04-10', endDate: '2027-04-12' },
      { id: 'pending', listingId: 'projector', status: 'pending' as const, startDate: '2027-04-10', endDate: '2027-04-12' },
    ]
    expect(hasAcceptedConflict(requests, 'camera', '2027-04-12', '2027-04-13')).toBe(true)
    expect(hasAcceptedConflict(requests, 'camera', '2027-04-13', '2027-04-14')).toBe(false)
    expect(hasAcceptedConflict(requests, 'projector', '2027-04-10', '2027-04-11')).toBe(false)
    expect(hasAcceptedConflict(requests, 'camera', '2027-04-10', '2027-04-12', 'old')).toBe(false)
  })
})
