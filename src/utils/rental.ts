import type { RentalRequest } from '../types'

export function rentalDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00.000Z`)
  const end = Date.parse(`${endDate}T00:00:00.000Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  if (new Date(start).toISOString().slice(0, 10) !== startDate || new Date(end).toISOString().slice(0, 10) !== endDate) return 0
  return Math.floor((end - start) / 86_400_000) + 1
}

export function validateRentalDates(
  startDate: string,
  endDate: string,
  options: { minDays?: number; maxDays?: number; today?: string } = {},
): { days: number; error: string } {
  if (!startDate || !endDate) return { days: 0, error: '' }
  const days = rentalDays(startDate, endDate)
  if (!days) return { days: 0, error: 'Choose valid calendar dates.' }
  if (days < 1) return { days, error: 'End date must be the same day or later.' }
  const today = options.today ?? new Date().toISOString().slice(0, 10)
  if (startDate < today) return { days, error: 'Start date must be today or later.' }
  if (options.minDays && days < options.minDays) return { days, error: `This item has a ${options.minDays}-day minimum.` }
  if (options.maxDays && days > options.maxDays) return { days, error: `This item can be rented for up to ${options.maxDays} days.` }
  return { days, error: '' }
}

export function rentalPrice(dailyPrice: number, deposit: number, days: number) {
  const rentalCharge = dailyPrice * days
  return { rentalCharge, deposit, estimatedTotal: rentalCharge + deposit }
}

export function hasAcceptedConflict(
  requests: (Pick<RentalRequest, 'listingId' | 'status' | 'startDate' | 'endDate'> & { id?: string })[],
  listingId: string,
  startDate: string,
  endDate: string,
  excludingId?: string,
) {
  return requests.some(request => request.listingId === listingId && request.status === 'accepted'
    && (excludingId === undefined || request.id !== excludingId)
    && request.startDate <= endDate && request.endDate >= startDate)
}
