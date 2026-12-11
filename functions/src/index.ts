import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore'
import { defineSecret, defineString } from 'firebase-functions/params'

initializeApp()
const db = getFirestore()
const region = 'asia-south1'
const allowedDomainsParam = defineString('CAMPUS_ALLOWED_DOMAINS', { default: '' })
const campusNameParam = defineString('CAMPUS_NAME', { default: 'PEC Chandigarh' })
const siteUrlParam = defineString('APP_SITE_URL', { default: 'http://localhost:5173' })
const emailFromParam = defineString('EMAIL_FROM', { default: '' })
const resendApiKey = defineSecret('RESEND_API_KEY')

function getAllowedDomains(): string[] {
  return allowedDomainsParam.value().split(',').map(x => x.trim().toLowerCase().replace(/^@/, '')).filter(Boolean)
}

function requireCampus(context: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  if (!context.auth) throw new HttpsError('unauthenticated', 'Please sign in with your campus Google account.')
  if (context.auth.token.email_verified !== true || context.auth.token.campusAuthorized !== true) {
    throw new HttpsError('permission-denied', 'Access is limited to the configured campus community.')
  }
  return context.auth
}

function parseDate(value: unknown, name: string): { raw: string; time: number } {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpsError('invalid-argument', `${name} must be a valid calendar date.`)
  }
  const time = Date.parse(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) {
    throw new HttpsError('invalid-argument', `${name} must be a valid calendar date.`)
  }
  return { raw: value, time }
}

function isOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart <= bEnd && aEnd >= bStart
}

function containsContactInfo(value: string) {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(value)
    || /(?:https?:\/\/|www\.)\S+/i.test(value)
    || /\b[a-z0-9-]+\.(?:com|net|org|in|io|co|edu|me|app)\b/i.test(value)
    || /\+?\d(?:[\s().-]*\d){7,}/.test(value)
    || /(?:^|\s)@[a-z0-9._]{2,}/i.test(value)
    || /\b(?:instagram|snapchat|whatsapp|telegram|discord|signal)\b/i.test(value)
}

export const ensureCampusAccess = onCall({ region }, async request => {
  const auth = request.auth
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in with Google to continue.')
  const email = typeof auth.token.email === 'string' ? auth.token.email.toLowerCase().trim() : ''
  const provider = (auth.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider
  const domains = getAllowedDomains()
  if (!domains.length) throw new HttpsError('failed-precondition', 'Campus email domains have not been configured by the RENTO administrator yet.')
  const emailDomain = email.split('@').at(-1) || ''
  if (provider !== 'google.com' || auth.token.email_verified !== true || !domains.includes(emailDomain)) {
    const user = await getAuth().getUser(auth.uid)
    await getAuth().setCustomUserClaims(auth.uid, { ...user.customClaims, campusAuthorized: false })
    throw new HttpsError('permission-denied', 'RENTO is currently limited to Google accounts from the configured campus community.')
  }
  const user = await getAuth().getUser(auth.uid)
  await getAuth().setCustomUserClaims(auth.uid, { ...user.customClaims, campusAuthorized: true })
  await getAuth().updateUser(auth.uid, { displayName: user.displayName || (auth.token.name as string | undefined) || 'Student' })
  const profileRef = db.collection('users').doc(auth.uid)
  const profile = await profileRef.get()
  await profileRef.set({
    displayName: user.displayName || (auth.token.name as string | undefined) || 'Student',
    email: user.email || '',
    photoURL: user.photoURL || '',
    campus: campusNameParam.value(),
    ...(profile.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true })
  return { allowed: true }
})

export const createRentalRequest = onCall({ region }, async request => {
  const auth = requireCampus(request)
  const listingId = typeof request.data?.listingId === 'string' ? request.data.listingId : ''
  if (!listingId) throw new HttpsError('invalid-argument', 'Choose a listing to request.')
  const start = parseDate(request.data?.startDate, 'Start date')
  const end = parseDate(request.data?.endDate, 'End date')
  const message = typeof request.data?.message === 'string' ? request.data.message.trim().slice(0, 500) : ''
  if (containsContactInfo(message)) throw new HttpsError('invalid-argument', 'Keep contact details private. Phone numbers, emails, links, and social handles are blocked on RENTO.')
  const days = Math.floor((end.time - start.time) / 86_400_000) + 1
  if (days < 1 || start.time < Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`)) {
    throw new HttpsError('invalid-argument', 'Choose a valid date range starting today or later.')
  }

  const listingRef = db.collection('listings').doc(listingId)
  const requestRef = db.collection('rentalRequests').doc()
  const user = await getAuth().getUser(auth.uid)
  const renterName = user.displayName || (auth.token.name as string | undefined) || 'Student'
  await db.runTransaction(async transaction => {
    const listingSnap = await transaction.get(listingRef)
    if (!listingSnap.exists) throw new HttpsError('not-found', 'This listing is no longer available.')
    const listing = listingSnap.data()!
    if (listing.status !== 'published' || listing.available !== true) throw new HttpsError('failed-precondition', 'This item is not available for new requests.')
    if (listing.ownerUid === auth.uid) throw new HttpsError('permission-denied', 'You cannot request your own listing.')
    const dailyPrice = Number(listing.dailyPrice)
    const deposit = Number(listing.deposit || 0)
    if (!Number.isSafeInteger(dailyPrice) || dailyPrice <= 0 || !Number.isSafeInteger(deposit) || deposit < 0) {
      throw new HttpsError('failed-precondition', 'The listing pricing needs to be corrected by its owner.')
    }
    if (listing.minDays && days < listing.minDays) throw new HttpsError('invalid-argument', `This item has a ${listing.minDays}-day minimum rental.`)
    if (listing.maxDays && days > listing.maxDays) throw new HttpsError('invalid-argument', `This item can be rented for up to ${listing.maxDays} days.`)
    const existing = await transaction.get(db.collection('rentalRequests').where('listingId', '==', listingId).where('status', '==', 'accepted'))
    const conflict = existing.docs.some(row => {
      const item = row.data()
      return typeof item.startDate === 'string' && typeof item.endDate === 'string' && isOverlap(start.raw, end.raw, item.startDate, item.endDate)
    })
    if (conflict) throw new HttpsError('failed-precondition', 'These dates overlap an accepted rental. Try another date range.')
    const rentalCharge = dailyPrice * days
    transaction.create(requestRef, {
      listingId,
      listingTitle: listing.title,
      listingImage: Array.isArray(listing.images) ? listing.images[0] || '' : '',
      ownerUid: listing.ownerUid,
      ownerName: listing.ownerName || 'Student owner',
      renterUid: auth.uid,
      renterName,
      renterPhoto: user.photoURL || '',
      startDate: start.raw,
      endDate: end.raw,
      billableDays: days,
      dailyPrice,
      rentalCharge,
      deposit,
      estimatedTotal: rentalCharge + deposit,
      message,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
  })
  return { requestId: requestRef.id }
})

export const updateRentalRequestStatus = onCall({ region }, async request => {
  const auth = requireCampus(request)
  const requestId = typeof request.data?.requestId === 'string' ? request.data.requestId : ''
  const status = typeof request.data?.status === 'string' ? request.data.status : ''
  if (!requestId || !['accepted', 'rejected', 'cancelled', 'completed'].includes(status)) {
    throw new HttpsError('invalid-argument', 'Choose an available request action.')
  }
  const requestRef = db.collection('rentalRequests').doc(requestId)
  await db.runTransaction(async transaction => {
    const currentSnap = await transaction.get(requestRef)
    if (!currentSnap.exists) throw new HttpsError('not-found', 'Rental request not found.')
    const current = currentSnap.data()!
    const owner = current.ownerUid === auth.uid
    const renter = current.renterUid === auth.uid
    const ownerDecision = owner && current.status === 'pending' && ['accepted', 'rejected'].includes(status)
    const ownerComplete = owner && current.status === 'accepted' && status === 'completed'
    const renterCancel = renter && current.status === 'pending' && status === 'cancelled'
    if (!ownerDecision && !ownerComplete && !renterCancel) throw new HttpsError('permission-denied', 'You cannot make that change to this request.')
    if (status === 'accepted') {
      const accepted = await transaction.get(db.collection('rentalRequests').where('listingId', '==', current.listingId).where('status', '==', 'accepted'))
      const conflict = accepted.docs.some(row => row.id !== requestId && isOverlap(current.startDate, current.endDate, row.data().startDate, row.data().endDate))
      if (conflict) throw new HttpsError('failed-precondition', 'Another accepted rental overlaps these dates.')
    }
    transaction.update(requestRef, { status, updatedAt: FieldValue.serverTimestamp() })
  })
  return { status }
})

async function sendEmail(to: string, subject: string, title: string, body: string, link: string) {
  const apiKey = resendApiKey.value()
  const from = emailFromParam.value()
  if (!apiKey || !from) {
    console.info('RENTO email skipped: RESEND_API_KEY or EMAIL_FROM is not configured.')
    return
  }
  const safe = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html: `<main style="font-family:Arial,sans-serif;color:#262124;max-width:560px;margin:24px auto;padding:24px"><p style="color:#c9364e;font-weight:bold;letter-spacing:2px">RENTO · CAMPUS RENTALS</p><h1 style="font-size:22px">${safe(title)}</h1><p>${safe(body)}</p><p><a href="${safe(link)}" style="display:inline-block;background:#c9364e;color:white;padding:12px 16px;text-decoration:none;border-radius:4px">View request</a></p><p style="color:#71696c;font-size:12px">Use your private RENTO request chat to coordinate the handover. Phone numbers, emails, links, and social handles are blocked. RENTO does not collect payments.</p></main>` }),
  })
  if (!response.ok) throw new Error(`Resend request failed with status ${response.status}`)
}

async function notifyParty(uid: string, subject: string, title: string, body: string, requestId: string, tab: 'sent' | 'received') {
  const user = await getAuth().getUser(uid).catch(() => null)
  if (!user?.email) return
  const base = siteUrlParam.value().replace(/\/$/, '')
  await sendEmail(user.email, subject, title, body, `${base}/dashboard?tab=${tab}&request=${encodeURIComponent(requestId)}`)
}

export const notifyOwnerOfNewRequest = onDocumentCreated({ document: 'rentalRequests/{requestId}', region, secrets: [resendApiKey] }, async event => {
  const request = event.data?.data()
  if (!request) return
  await notifyParty(
    request.ownerUid,
    `Rental request: ${request.listingTitle}`,
    `A student requested ${request.listingTitle}`,
    `${request.renterName} asked for ${request.startDate} through ${request.endDate}. Status: pending. Estimated amount: ₹${request.estimatedTotal} (₹${request.deposit} refundable deposit shown separately).`,
    event.params.requestId,
    'received',
  )
})

export const notifyRenterOfStatusChange = onDocumentUpdated({ document: 'rentalRequests/{requestId}', region, secrets: [resendApiKey] }, async event => {
  const before = event.data?.before.data()
  const after = event.data?.after.data()
  if (!before || !after || before.status === after.status) return
  const status = String(after.status)
  await notifyParty(
    after.renterUid,
    `Request ${status}: ${after.listingTitle}`,
    `Your request was ${status}`,
    `${after.ownerName} updated your request for ${after.listingTitle} (${after.startDate} through ${after.endDate}). New status: ${status}.`,
    event.params.requestId,
    'sent',
  )
})
