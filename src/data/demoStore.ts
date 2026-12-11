import { sampleListings, sampleRequests } from './demo'
import type { Feedback, Listing, RentalMessage, RentalRequest } from '../types'

const KEY = 'rento-demo-v1'
export interface DemoState {
  listings: Listing[]
  requests: RentalRequest[]
  messages: Record<string, RentalMessage[]>
  favourites: Record<string, string[]>
  feedback: Feedback[]
}

const initial = (): DemoState => ({ listings: sampleListings, requests: sampleRequests, messages: {}, favourites: {}, feedback: [] })

export function readDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initial()
    const value = JSON.parse(raw) as Partial<DemoState>
    return {
      listings: Array.isArray(value.listings) ? value.listings : sampleListings,
      requests: Array.isArray(value.requests) ? value.requests : sampleRequests,
      messages: value.messages ?? {},
      favourites: value.favourites ?? {},
      feedback: value.feedback ?? [],
    }
  } catch {
    return initial()
  }
}

export function writeDemoState(state: DemoState) {
  localStorage.setItem(KEY, JSON.stringify(state))
  window.dispatchEvent(new Event('rento-demo-change'))
}

export function resetDemoState() {
  localStorage.removeItem(KEY)
  window.dispatchEvent(new Event('rento-demo-change'))
}
