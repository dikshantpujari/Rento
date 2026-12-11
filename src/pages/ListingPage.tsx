import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Heart, MapPin, MessageSquare, Package, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { useApp } from '../context'
import type { Listing, Feedback } from '../types'
import { createRequest, getFavourites, getListing, getListings, submitFeedback, toggleFavourite } from '../services/marketplace'
import { ListingCard } from '../components/ListingCard'
import { rentalDays, rentalPrice, validateRentalDates } from '../utils/rental'

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const niceDate = (value: string) => value ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`)) : 'Choose a date'

export default function ListingPage() {
  const { id = '' } = useParams()
  const { user, openLogin, toast, refresh, revision } = useApp()
  const [listing, setListing] = useState<Listing>()
  const [related, setRelated] = useState<Listing[]>([])
  const [favourites, setFavourites] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [requestRef, setRequestRef] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('This listing seems misleading')
  const [reportNote, setReportNote] = useState('')
  const [reporting, setReporting] = useState(false)
  const [reportSent, setReportSent] = useState(false)
  const [reportError, setReportError] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([getListing(id), getListings(user), getFavourites(user)]).then(([item, all, saved]) => {
      if (!active) return
      setListing(item); setRelated(all.filter(x => x.id !== id && x.status === 'published' && x.available).slice(0, 3)); setFavourites(saved)
    }).catch(() => { if (active) setListing(undefined) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, user, revision])
  const days = useMemo(() => {
    if (!start || !end) return 0
    return rentalDays(start, end)
  }, [start, end])
  const dateError = useMemo(() => {
    if (!listing || !start || !end) return ''
    return validateRentalDates(start, end, { minDays: listing.minDays, maxDays: listing.maxDays, today: today() }).error
  }, [listing, start, end, days])
  const isOwner = Boolean(user && listing && user.uid === listing.ownerUid)
  const estimate = listing ? rentalPrice(listing.dailyPrice, listing.deposit, days) : { rentalCharge: 0, deposit: 0, estimatedTotal: 0 }
  const canRequest = Boolean(user && listing && !isOwner && listing.available && listing.status === 'published' && start && end && !dateError)
  const doRequest = async () => {
    if (!listing) return
    if (!user) { openLogin(); return }
    setSubmitting(true)
    try {
      const createdId = await createRequest(listing, user, start, end, message.trim())
      setRequestRef(createdId)
      setMessage('')
      refresh()
      toast('Your request is on its way. No payment has been collected.')
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not submit this request.', 'error') }
    finally { setSubmitting(false) }
  }
  const doFavourite = async () => {
    if (!listing) return
    if (!user) { openLogin(); return }
    try { setFavourites(await toggleFavourite(user, listing.id)); toast(favourites.includes(listing.id) ? 'Removed from saved items.' : 'Saved for later.'); refresh() }
    catch (error) { toast(error instanceof Error ? error.message : 'Could not save this listing.', 'error') }
  }
  const doReport = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!listing) return
    setReporting(true); setReportError('')
    const entry: Feedback = { ease: '', use: '', concerns: `LISTING REPORT — ${listing.id}: ${reportReason}${reportNote ? `; ${reportNote}` : ''}`, categories: [], missing: '', improve: '', createdAt: Date.now(), userUid: user?.uid }
    try { await submitFeedback(entry); setReportSent(true); toast('Thanks. The listing report was recorded in this prototype.') }
    catch (error) { setReportError(error instanceof Error ? error.message : 'The report could not be saved.') }
    finally { setReporting(false) }
  }
  if (loading) return <div className="detail-loading container"><span className="spinner" /> Loading item details…</div>
  if (!listing || listing.status !== 'published') return <div className="not-found container"><Package size={36} /><span className="eyebrow">NOT ON THE SHELF</span><h1>We can’t find that item.</h1><p>It may have been removed or made unavailable.</p><Link to="/explore" className="button button-primary">Back to explore <ArrowRight size={16} /></Link></div>
  return <div className="detail-page"><div className="container"><div className="breadcrumbs"><Link to="/">Home</Link><span>›</span><Link to="/explore">Explore</Link><span>›</span><span>{listing.title}</span></div>
    <div className="detail-layout"><section className="detail-gallery"><div className="detail-main-photo"><img src={listing.images[activeImage] || listing.images[0]} alt={listing.photosIllustrative ? `Illustrative sample photo for ${listing.title}` : `Owner-provided photo of ${listing.title}`} onError={event => { event.currentTarget.style.visibility = 'hidden' }} />{listing.photosIllustrative && <span className="photo-illustrative">ILLUSTRATIVE SAMPLE PHOTO</span>}<span className="photo-number">{String(activeImage + 1).padStart(2, '0')} <i>/</i> {String(listing.images.length).padStart(2, '0')}</span>{listing.images.length > 1 && <div className="gallery-arrows"><button className="icon-button" aria-label="Previous photo" onClick={() => setActiveImage(x => (x + listing.images.length - 1) % listing.images.length)}><ChevronLeft /></button><button className="icon-button" aria-label="Next photo" onClick={() => setActiveImage(x => (x + 1) % listing.images.length)}><ChevronRight /></button></div>}</div>
      {listing.images.length > 1 && <div className="detail-thumbnails">{listing.images.map((img, i) => <button key={img} className={activeImage === i ? 'selected' : ''} onClick={() => setActiveImage(i)} aria-label={`View photo ${i + 1}`}><img src={img} alt="" /></button>)}</div>}
      <div className="description-block"><span className="eyebrow">A LITTLE MORE ABOUT IT</span><h2>Good to know.</h2><p>{listing.description}</p><div className="spec-grid"><div><span>Category</span><b>{listing.category}</b></div><div><span>Condition</span><b>{listing.condition}</b></div><div><span>Pickup spot</span><b>{listing.pickupArea}</b></div><div><span>Campus</span><b>{listing.campus}</b></div>{listing.minDays && <div><span>Minimum</span><b>{listing.minDays} {listing.minDays === 1 ? 'day' : 'days'}</b></div>}{listing.maxDays && <div><span>Maximum</span><b>{listing.maxDays} {listing.maxDays === 1 ? 'day' : 'days'}</b></div>}</div>{listing.photosIllustrative && <div className="photo-caption-note"><i /> These are illustrative sample images, not photos of a specific student’s item.</div>}</div>
    </section><aside className="detail-sidebar"><div className="detail-card"><div className="detail-card-top"><span className="category-label-chip">{listing.category}</span><button className={`icon-button detail-fav ${favourites.includes(listing.id) ? 'is-favourite' : ''}`} onClick={() => void doFavourite()} aria-label="Save listing"><Heart size={19} fill={favourites.includes(listing.id) ? 'currentColor' : 'none'} /></button></div><h1>{listing.title}</h1><div className="detail-location"><MapPin size={15} />{listing.pickupArea}<span>·</span>{listing.campus}</div>
      <div className="detail-owner"><div className="owner-avatar">{listing.ownerPhoto ? <img src={listing.ownerPhoto} alt="" /> : listing.ownerName.slice(0, 1)}</div><div><span>LISTED BY</span><b>{listing.ownerName}</b></div><span className="owner-since">Campus member</span></div>
      <div className="detail-rate"><div><strong>₹{listing.dailyPrice}</strong><span> / day</span></div><p>{listing.deposit ? `₹${listing.deposit.toLocaleString('en-IN')} refundable deposit` : 'No refundable deposit specified'}</p></div>
      {requestRef ? <div className="request-success"><div className="success-icon"><Check size={19} /></div><span className="eyebrow">REQUEST SENT</span><h2>Nice one. It’s with the owner.</h2><p>Reference <strong>{requestRef.slice(-8).toUpperCase()}</strong>. You can track it in your dashboard. Payment and handover are arranged separately.</p><Link to="/dashboard?tab=sent" className="button button-primary full-width">Track your request <ArrowRight size={16} /></Link></div> : <div className="request-form"><div className="request-form-heading"><CalendarDays size={17} /><span>WHEN DO YOU NEED IT?</span></div>
        {isOwner ? <div className="owner-own-item"><Package size={18} /><b>This is your listing.</b><p>Try another item from the shelf to request a rental.</p></div> : !listing.available ? <div className="owner-own-item"><TriangleAlert size={18} /><b>Not available right now.</b><p>Check back later or browse other items.</p></div> : <>
          <div className="date-fields"><label>Pick-up date<input type="date" value={start} min={today()} onChange={e => setStart(e.target.value)} /></label><label>Return date<input type="date" value={end} min={start || today()} onChange={e => setEnd(e.target.value)} /></label></div>
          {dateError && <p className="field-error">{dateError}</p>}
          {days > 0 && !dateError && <div className="date-summary"><span>{days} billable {days === 1 ? 'day' : 'days'}</span><span>{niceDate(start)} → {niceDate(end)}</span></div>}
          <label className="message-label">A note to the owner <span>OPTIONAL</span><textarea value={message} onChange={e => setMessage(e.target.value)} maxLength={500} placeholder="What are you using it for? When can you pick it up?" /></label>
          {days > 0 && !dateError && <div className="price-breakdown"><div><span>₹{listing.dailyPrice} × {days} {days === 1 ? 'day' : 'days'}</span><span>₹{estimate.rentalCharge.toLocaleString('en-IN')}</span></div><div><span>Refundable deposit <small>(returned after handover)</small></span><span>₹{estimate.deposit.toLocaleString('en-IN')}</span></div><div className="estimate-total"><span>Estimated total <small>no payment collected here</small></span><strong>₹{estimate.estimatedTotal.toLocaleString('en-IN')}</strong></div></div>}
          <button className="button button-primary full-width request-button" onClick={() => void doRequest()} disabled={submitting || (user ? !canRequest : Boolean(start || end) && (!start || !end || Boolean(dateError)))}>{submitting ? <><span className="button-spinner" /> Sending request…</> : user ? <>Request to rent <ArrowRight size={17} /></> : <>Sign in to request <ArrowRight size={17} /></>}</button>
          <p className="payment-note"><ShieldCheck size={14} /> No payment is collected by RENTO. You’ll arrange the handover with the owner.</p>
          </>}
      </div>}
      <button className="report-listing" onClick={() => { setReportOpen(true); setReportSent(false) }}><TriangleAlert size={14} /> Something off? Report this listing</button>
    </div><div className="side-trust-note"><MessageSquare size={16} /><p><b>Good sharing starts with a chat.</b> Confirm the item's condition and handover details with each other before agreeing.</p></div></aside></div>
    {related.length > 0 && <section className="related-section"><div className="section-heading"><div><span className="eyebrow">KEEP LOOKING</span><h2>More on the <em>shelf.</em></h2></div><Link to="/explore" className="text-link">All rentals <ArrowRight size={16} /></Link></div><div className="listing-grid">{related.map(x => <ListingCard key={x.id} listing={x} favourite={favourites.includes(x.id)} />)}</div></section>}
  </div>
  {reportOpen && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setReportOpen(false) }}><section className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-heading"><button className="modal-close icon-button" onClick={() => setReportOpen(false)} aria-label="Close report"><X size={19} /></button>{reportSent ? <div className="report-success"><div className="success-icon"><Check /></div><span className="eyebrow">REPORT RECORDED</span><h2 id="report-heading">Thanks for looking out.</h2><p>Your report has been recorded as prototype feedback. It has not been reviewed by a live moderation team.</p><button className="button button-primary full-width" onClick={() => setReportOpen(false)}>Done</button></div> : <form onSubmit={event => void doReport(event)}><div className="report-icon"><TriangleAlert size={19} /></div><span className="eyebrow">HELP KEEP THE SHELF THOUGHTFUL</span><h2 id="report-heading">What’s not right?</h2><p>Tell us what you noticed about “{listing.title}”. Reports in this prototype are recorded with feedback.</p><label className="form-label">Reason<select value={reportReason} onChange={e => setReportReason(e.target.value)}><option>This listing seems misleading</option><option>Item may be prohibited or unsafe</option><option>Price or deposit needs clarification</option><option>Something else</option></select></label><label className="form-label">More detail <span>OPTIONAL</span><textarea maxLength={500} value={reportNote} onChange={e => setReportNote(e.target.value)} placeholder="A little context helps." /></label>{reportError && <p className="field-error">{reportError}</p>}<button className="button button-primary full-width" disabled={reporting}>{reporting ? 'Saving…' : 'Send report'} <ArrowRight size={16} /></button></form>}</section></div>}
  </div>
}
