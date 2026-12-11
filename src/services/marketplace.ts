import { firebaseConfigured } from './firebase'
import { readDemoState, writeDemoState } from '../data/demoStore'
import type { AppUser, Feedback, Listing, RentalMessage, RentalRequest } from '../types'
import { hasAcceptedConflict, rentalPrice, validateRentalDates } from '../utils/rental'

const demoMode = () => !firebaseConfigured
const ms = (value: unknown) => typeof value === 'number' ? value : (value as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Date.now()
const fromListing = (id: string, value: Record<string, unknown>): Listing => ({ ...value, id, createdAt: ms(value.createdAt) } as Listing)
const fromRequest = (id: string, value: Record<string, unknown>): RentalRequest => ({ ...value, id, createdAt: ms(value.createdAt) } as RentalRequest)
const contactInfoPatterns = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /(?:https?:\/\/|www\.)\S+/i,
  /\b[a-z0-9-]+\.(?:com|net|org|in|io|co|edu|me|app)\b/i,
  /\+?\d(?:[\s().-]*\d){7,}/,
  /(?:^|\s)@[a-z0-9._]{2,}/i,
  /\b(?:instagram|snapchat|whatsapp|telegram|discord|signal)\b/i,
]
const firestoreClient = async () => {
  const [firebase, firestore] = await Promise.all([import('./firebase'), import('firebase/firestore')])
  return { ...(await firebase.getFirebaseServices()), ...firestore }
}

export const isDemoMode = demoMode

export async function getListings(user?: AppUser | null): Promise<Listing[]> {
  if (demoMode()) {
    const rows = readDemoState().listings
    return rows.filter(x => x.status === 'published' && x.available || x.ownerUid === user?.uid)
  }
  const { db, collection, getDocs, query, where, orderBy } = await firestoreClient()
  const publicSnap = await getDocs(query(collection(db, 'listings'), where('status', '==', 'published'), where('available', '==', true), orderBy('createdAt', 'desc')))
  const rows = publicSnap.docs.map(x => fromListing(x.id, x.data()))
  if (user) {
    const mine = await getDocs(query(collection(db, 'listings'), where('ownerUid', '==', user.uid), orderBy('createdAt', 'desc')))
    const known = new Set(rows.map(x => x.id))
    mine.docs.forEach(x => { if (!known.has(x.id)) rows.push(fromListing(x.id, x.data())) })
  }
  return rows
}

export async function getListing(id: string): Promise<Listing | undefined> {
  if (demoMode()) return readDemoState().listings.find(x => x.id === id)
  const { db, doc, getDoc } = await firestoreClient()
  const snap = await getDoc(doc(db, 'listings', id))
  return snap.exists() ? fromListing(snap.id, snap.data()) : undefined
}

export async function saveListing(input: Omit<Listing, 'id' | 'createdAt'>, files: File[] = [], id?: string): Promise<string> {
  if (demoMode()) {
    const state = readDemoState()
    const nextId = id ?? `demo-${crypto.randomUUID()}`
    const prior = state.listings.find(x => x.id === nextId)
    const row: Listing = { ...input, id: nextId, createdAt: prior?.createdAt ?? Date.now(), demo: true }
    state.listings = prior ? state.listings.map(x => x.id === nextId ? row : x) : [row, ...state.listings]
    writeDemoState(state)
    return nextId
  }
  const { db, storage, ref, uploadBytes, getDownloadURL, updateDoc, doc, addDoc, collection, serverTimestamp } = await Promise.all([
    import('./firebase').then(x => x.getFirebaseServices()), import('firebase/storage'), import('firebase/firestore'),
  ]).then(([firebase, storageSdk, firestore]) => ({ ...firebase, ...storageSdk, ...firestore }))
  const images = [...input.images]
  for (const [index, file] of files.entries()) {
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) throw new Error('Each photo must be an image smaller than 5 MB.')
    const path = `listing-images/${input.ownerUid}/${crypto.randomUUID()}-${index}`
    const taskRef = ref(storage, path)
    await uploadBytes(taskRef, file, { contentType: file.type })
    images.push(await getDownloadURL(taskRef))
  }
  const payload = Object.fromEntries(Object.entries({ ...input, images, updatedAt: serverTimestamp() }).filter(([, value]) => value !== undefined))
  if (id) { await updateDoc(doc(db, 'listings', id), payload); return id }
  const created = await addDoc(collection(db, 'listings'), { ...payload, createdAt: serverTimestamp() })
  return created.id
}

export async function removeListing(id: string) {
  if (demoMode()) {
    const state = readDemoState()
    state.listings = state.listings.map(x => x.id === id ? { ...x, status: 'unavailable', available: false } : x)
    writeDemoState(state)
    return
  }
  const { db, doc, updateDoc } = await firestoreClient()
  await updateDoc(doc(db, 'listings', id), { status: 'unavailable', available: false, updatedAt: Date.now() })
}

export async function createRequest(listing: Listing, user: AppUser, startDate: string, endDate: string, message: string): Promise<string> {
  if (listing.ownerUid === user.uid) throw new Error('You cannot request your own listing.')
  if (contactInfoPatterns.some(pattern => pattern.test(message))) throw new Error('Keep contact details private. Phone numbers, emails, links, and social handles are blocked on RENTO.')
  const validation = validateRentalDates(startDate, endDate, { minDays: listing.minDays, maxDays: listing.maxDays })
  if (validation.error) throw new Error(validation.error)
  const days = validation.days
  if (demoMode()) {
    const state = readDemoState()
    if (hasAcceptedConflict(state.requests, listing.id, startDate, endDate)) throw new Error('These dates overlap an accepted rental. Try another date range.')
    const id = `demo-${crypto.randomUUID()}`
    const amount = rentalPrice(listing.dailyPrice, listing.deposit, days)
    state.requests.unshift({ id, listingId: listing.id, listingTitle: listing.title, listingImage: listing.images[0], ownerUid: listing.ownerUid, ownerName: listing.ownerName, renterUid: user.uid, renterName: user.name, renterPhoto: user.photoURL, startDate, endDate, billableDays: days, dailyPrice: listing.dailyPrice, ...amount, message, status: 'pending', createdAt: Date.now(), demo: true })
    writeDemoState(state)
    return id
  }
  const { functions, httpsCallable } = await import('./firebase').then(async firebase => ({ ...(await firebase.getFirebaseServices()), ...(await import('firebase/functions')) }))
  const call = httpsCallable<{ listingId: string; startDate: string; endDate: string; message: string }, { requestId: string }>(functions, 'createRentalRequest')
  return (await call({ listingId: listing.id, startDate, endDate, message })).data.requestId
}

export async function getRequests(user: AppUser): Promise<RentalRequest[]> {
  if (demoMode()) return readDemoState().requests.filter(x => x.ownerUid === user.uid || x.renterUid === user.uid)
  const { db, collection, getDocs, query, where, orderBy } = await firestoreClient()
  const [incoming, outgoing] = await Promise.all([
    getDocs(query(collection(db, 'rentalRequests'), where('ownerUid', '==', user.uid), orderBy('createdAt', 'desc'))),
    getDocs(query(collection(db, 'rentalRequests'), where('renterUid', '==', user.uid), orderBy('createdAt', 'desc'))),
  ])
  const rows = new Map<string, RentalRequest>()
  ;[...incoming.docs, ...outgoing.docs].forEach(x => rows.set(x.id, fromRequest(x.id, x.data())))
  return [...rows.values()].sort((a, b) => b.createdAt - a.createdAt)
}

export function subscribeToRequests(
  user: AppUser,
  onRequests: (requests: RentalRequest[]) => void,
  onError: (error: Error) => void,
): () => void {
  if (demoMode()) {
    const read = () => onRequests(readDemoState().requests
      .filter(item => item.ownerUid === user.uid || item.renterUid === user.uid)
      .sort((a, b) => b.createdAt - a.createdAt))
    read()
    window.addEventListener('rento-demo-change', read)
    window.addEventListener('storage', read)
    return () => {
      window.removeEventListener('rento-demo-change', read)
      window.removeEventListener('storage', read)
    }
  }
  let cancelled = false
  const unsubscribe: Array<() => void> = []
  const incoming = new Map<string, RentalRequest>()
  const outgoing = new Map<string, RentalRequest>()
  const publish = () => {
    const merged = new Map([...incoming, ...outgoing])
    onRequests([...merged.values()].sort((a, b) => b.createdAt - a.createdAt))
  }
  void firestoreClient().then(({ db, collection, onSnapshot, orderBy, query, where }) => {
    if (cancelled) return
    const makeQuery = (field: 'ownerUid' | 'renterUid') => query(
      collection(db, 'rentalRequests'), where(field, '==', user.uid), orderBy('createdAt', 'desc'),
    )
    unsubscribe.push(onSnapshot(makeQuery('ownerUid'), snapshot => {
      incoming.clear()
      snapshot.docs.forEach(item => incoming.set(item.id, fromRequest(item.id, item.data())))
      publish()
    }, error => onError(error)))
    unsubscribe.push(onSnapshot(makeQuery('renterUid'), snapshot => {
      outgoing.clear()
      snapshot.docs.forEach(item => outgoing.set(item.id, fromRequest(item.id, item.data())))
      publish()
    }, error => onError(error)))
  }).catch(error => onError(error instanceof Error ? error : new Error('Could not update your requests.')))
  return () => {
    cancelled = true
    unsubscribe.forEach(stop => stop())
  }
}

export async function changeRequestStatus(id: string, status: RentalRequest['status'], user: AppUser) {
  if (demoMode()) {
    const state = readDemoState()
    const request = state.requests.find(x => x.id === id)
    if (!request) throw new Error('Request not found.')
    const ownerAction = user.uid === request.ownerUid && request.status === 'pending' && ['accepted', 'rejected'].includes(status)
    const ownerComplete = user.uid === request.ownerUid && request.status === 'accepted' && status === 'completed'
    const renterAction = user.uid === request.renterUid && request.status === 'pending' && status === 'cancelled'
    if (!ownerAction && !ownerComplete && !renterAction) throw new Error('This action is not available for this request.')
    if (status === 'accepted' && hasAcceptedConflict(state.requests, request.listingId, request.startDate, request.endDate, id)) throw new Error('Another accepted request overlaps these dates.')
    state.requests = state.requests.map(x => x.id === id ? { ...x, status } : x)
    writeDemoState(state)
    return
  }
  const { functions, httpsCallable } = await import('./firebase').then(async firebase => ({ ...(await firebase.getFirebaseServices()), ...(await import('firebase/functions')) }))
  const call = httpsCallable(functions, 'updateRentalRequestStatus')
  await call({ requestId: id, status })
}

export function validateChatMessage(value: string): string | undefined {
  const body = value.trim()
  if (!body) return 'Write a message before sending.'
  if (body.length > 1000) return 'Messages can be up to 1,000 characters.'
  if (contactInfoPatterns.some(pattern => pattern.test(body))) {
    return 'Keep contact details private. Phone numbers, emails, links, and social handles are blocked in RENTO chat.'
  }
}

function assertChatAccess(request: RentalRequest, user: AppUser, sending = false) {
  if (user.uid !== request.ownerUid && user.uid !== request.renterUid) throw new Error('Only the owner and renter can open this chat.')
  const allowedStatuses = sending ? ['accepted'] : ['accepted', 'completed']
  if (!allowedStatuses.includes(request.status)) throw new Error('Chat becomes available after the owner accepts the request.')
}

const fromMessage = (id: string, requestId: string, value: Record<string, unknown>): RentalMessage => ({
  ...value, id, requestId, createdAt: ms(value.createdAt),
} as RentalMessage)

export function subscribeToRequestMessages(
  request: RentalRequest,
  user: AppUser,
  onMessages: (messages: RentalMessage[]) => void,
  onError: (error: Error) => void,
): () => void {
  assertChatAccess(request, user)
  if (demoMode()) {
    const read = () => onMessages(readDemoState().messages[request.id] ?? [])
    read()
    window.addEventListener('rento-demo-change', read)
    window.addEventListener('storage', read)
    return () => {
      window.removeEventListener('rento-demo-change', read)
      window.removeEventListener('storage', read)
    }
  }
  let unsubscribe: (() => void) | undefined
  let cancelled = false
  void firestoreClient().then(({ db, collection, onSnapshot, orderBy, query }) => {
    if (cancelled) return
    const messages = query(collection(db, 'requestChats', request.id, 'messages'), orderBy('createdAt', 'asc'))
    unsubscribe = onSnapshot(messages, snapshot => {
      onMessages(snapshot.docs.map(item => fromMessage(item.id, request.id, item.data())))
    }, error => onError(error))
  }).catch(error => onError(error instanceof Error ? error : new Error('Could not open this chat.')))
  return () => { cancelled = true; unsubscribe?.() }
}

export async function sendRequestMessage(request: RentalRequest, user: AppUser, value: string): Promise<void> {
  assertChatAccess(request, user, true)
  const body = value.trim()
  const validation = validateChatMessage(body)
  if (validation) throw new Error(validation)
  if (demoMode()) {
    const state = readDemoState()
    const row: RentalMessage = { id: `demo-${crypto.randomUUID()}`, requestId: request.id, senderUid: user.uid, senderName: user.name, body, createdAt: Date.now() }
    state.messages[request.id] = [...(state.messages[request.id] ?? []), row]
    writeDemoState(state)
    return
  }
  const { db, addDoc, collection, serverTimestamp } = await firestoreClient()
  await addDoc(collection(db, 'requestChats', request.id, 'messages'), {
    senderUid: user.uid,
    senderName: user.name,
    body,
    createdAt: serverTimestamp(),
  })
}

export async function getFavourites(user?: AppUser | null): Promise<string[]> {
  if (!user) return []
  if (demoMode()) return readDemoState().favourites[user.uid] ?? []
  const { db, collection, getDocs } = await firestoreClient()
  const snap = await getDocs(collection(db, 'users', user.uid, 'favourites'))
  return snap.docs.map(x => x.id)
}

export async function toggleFavourite(user: AppUser, listingId: string): Promise<string[]> {
  if (demoMode()) {
    const state = readDemoState()
    const current = state.favourites[user.uid] ?? []
    state.favourites[user.uid] = current.includes(listingId) ? current.filter(x => x !== listingId) : [...current, listingId]
    writeDemoState(state)
    return state.favourites[user.uid]
  }
  const { db, doc, getDoc, deleteDoc, setDoc } = await firestoreClient()
  const favouriteRef = doc(db, 'users', user.uid, 'favourites', listingId)
  const exists = await getDoc(favouriteRef)
  if (exists.exists()) await deleteDoc(favouriteRef)
  else await setDoc(favouriteRef, { listingId, createdAt: Date.now() })
  return getFavourites(user)
}

export async function submitFeedback(feedback: Feedback) {
  if (demoMode()) {
    const state = readDemoState()
    state.feedback.unshift(feedback)
    writeDemoState(state)
    return 'Saved in this browser'
  }
  const { db, addDoc, collection } = await firestoreClient()
  await addDoc(collection(db, 'feedback'), feedback)
  return 'Saved to RENTO'
}
