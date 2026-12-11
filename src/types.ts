export const CATEGORIES = [
  'Electronics', 'Academic Essentials', 'Photography', 'Project Equipment',
  'Sports & Outdoors', 'Events & Entertainment', 'Creative Tools', 'Other Essentials',
] as const

export type Category = typeof CATEGORIES[number]
export type ListingStatus = 'published' | 'draft' | 'unavailable'
export type RequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed'

export interface Listing {
  id: string
  ownerUid: string
  ownerName: string
  ownerPhoto?: string
  title: string
  description: string
  category: Category
  dailyPrice: number
  deposit: number
  condition: string
  pickupArea: string
  campus: string
  images: string[]
  available: boolean
  minDays?: number
  maxDays?: number
  status: ListingStatus
  createdAt: number
  photosIllustrative?: boolean
  demo?: boolean
}

export interface RentalRequest {
  id: string
  listingId: string
  listingTitle: string
  listingImage: string
  ownerUid: string
  ownerName: string
  renterUid: string
  renterName: string
  renterPhoto?: string
  startDate: string
  endDate: string
  billableDays: number
  dailyPrice: number
  rentalCharge: number
  deposit: number
  estimatedTotal: number
  message: string
  status: RequestStatus
  createdAt: number
  demo?: boolean
}

export interface RentalMessage {
  id: string
  requestId: string
  senderUid: string
  senderName: string
  body: string
  createdAt: number
}

export interface AppUser {
  uid: string
  name: string
  email?: string
  photoURL?: string
  demo?: boolean
}

export interface Feedback {
  ease: string
  use: string
  concerns: string
  categories: string[]
  missing: string
  improve: string
  createdAt: number
  userUid?: string
}
