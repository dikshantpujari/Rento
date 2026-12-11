import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, Check, ChevronRight, CircleUserRound, Clock3, Heart, Inbox, MapPin, MessageCircle, Package, Pencil, RotateCcw, ShieldCheck, ShoppingBag, X } from 'lucide-react'
import { useApp } from '../context'
import { getFavourites, getListings, getRequests, changeRequestStatus, subscribeToRequests } from '../services/marketplace'
import { resetDemoState } from '../data/demoStore'
import { type AppUser, type Listing, type RentalRequest, type RequestStatus } from '../types'
import { ListingCard } from '../components/ListingCard'
import { BrandMark } from '../components/SiteLayout'
import { RequestChat } from '../components/RequestChat'

type Tab = 'profile' | 'listings' | 'sent' | 'received' | 'saved'
const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: 'My profile', icon: <CircleUserRound size={17} /> },
  { id: 'listings', label: 'My listings', icon: <Package size={17} /> },
  { id: 'sent', label: 'Requests I sent', icon: <ShoppingBag size={17} /> },
  { id: 'received', label: 'Requests I received', icon: <Inbox size={17} /> },
  { id: 'saved', label: 'My favourites', icon: <Heart size={17} /> },
]
const labels: Record<RequestStatus, string> = { pending: 'Awaiting reply', accepted: 'Accepted', rejected: 'Declined', cancelled: 'Cancelled', completed: 'Completed' }

function EmptyState({ icon, title, children, to = '/explore', action = 'Explore the shelf' }: { icon: React.ReactNode; title: string; children: React.ReactNode; to?: string; action?: string }) {
  return <div className="dashboard-empty"><div className="dashboard-empty-icon">{icon}</div><span className="eyebrow">NOTHING HERE YET</span><h3>{title}</h3><p>{children}</p><Link to={to} className="button button-outline">{action} <ArrowRight size={15} /></Link></div>
}

function RequestRow({ request, incoming, user, onStatus, onOpenChat }: { request: RentalRequest; incoming: boolean; user: AppUser; onStatus: (id: string, status: RequestStatus) => void; onOpenChat: (request: RentalRequest) => void }) {
  const person = incoming ? request.renterName : request.ownerName
  const hasChat = request.status === 'accepted' || request.status === 'completed'
  return <article className="dashboard-request-row">
    <div className="request-thumb"><img src={request.listingImage} alt="" /><span>{request.listingTitle}</span></div>
    <div className="request-row-main"><Link to={`/listing/${request.listingId}`}>{request.listingTitle}</Link><span>{incoming ? 'Request from' : 'Owner'} <b>{person}</b></span><span><CalendarDays size={13} /> {request.startDate} — {request.endDate} <i>·</i> {request.billableDays} {request.billableDays === 1 ? 'day' : 'days'}</span>{incoming && request.message && <p className="request-message">“{request.message}”</p>}</div>
    <div className="request-row-summary"><span className={`status-badge ${request.status}`}><i />{labels[request.status]}</span><b>₹{request.estimatedTotal.toLocaleString('en-IN')}</b><small>₹{request.rentalCharge} rent + ₹{request.deposit} deposit</small></div>
    <div className="request-row-actions">
      {incoming && request.status === 'pending' && user.uid === request.ownerUid ? <><button className="button button-small button-primary" onClick={() => onStatus(request.id, 'accepted')}><Check size={14} /> Accept</button><button className="button button-small button-muted" onClick={() => onStatus(request.id, 'rejected')}><X size={14} /> Decline</button></>
        : hasChat ? <><button className="button button-small button-primary" onClick={() => onOpenChat(request)}><MessageCircle size={14} /> {request.status === 'completed' ? 'View chat' : 'Open chat'}</button>{incoming && request.status === 'accepted' && user.uid === request.ownerUid && <button className="button button-small button-muted" onClick={() => onStatus(request.id, 'completed')}><Check size={14} /> Mark completed</button>}</>
        : !incoming && request.status === 'pending' && user.uid === request.renterUid ? <button className="button button-small button-muted" onClick={() => onStatus(request.id, 'cancelled')}>Cancel request</button>
        : <Link to={`/listing/${request.listingId}`} className="request-details-link">View item <ChevronRight size={15} /></Link>}
    </div>
  </article>
}

export default function DashboardPage() {
  const { user, openLogin, toast, refresh, revision } = useApp()
  const [params, setParams] = useSearchParams()
  const [listings, setListings] = useState<Listing[]>([])
  const [requests, setRequests] = useState<RentalRequest[]>([])
  const [favourites, setFavourites] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [chatRequest, setChatRequest] = useState<RentalRequest | null>(null)
  const recentRequests = useRef<RentalRequest[]>([])
  const activeTab = (tabs.some(x => x.id === params.get('tab')) ? params.get('tab') : 'profile') as Tab
  const choose = (tab: Tab) => setParams({ tab }, { replace: true })
  useEffect(() => {
    if (!user) { setLoading(false); return }
    let active = true; setLoading(true); recentRequests.current = []
    const stopRequests = subscribeToRequests(user, rows => {
      if (!active) return
      const newlyAccepted = rows.find(request => request.renterUid === user.uid && request.status === 'accepted'
        && recentRequests.current.some(previous => previous.id === request.id && previous.status === 'pending'))
      recentRequests.current = rows
      setRequests(rows)
      if (newlyAccepted) setChatRequest(newlyAccepted)
    }, () => { if (active) setError('Your requests could not refresh in real time. Check your connection and reopen the dashboard.') })
    Promise.all([getListings(user), getRequests(user), getFavourites(user)]).then(([items, requestItems, saved]) => {
      if (active) { setListings(items.filter(x => x.ownerUid === user.uid)); recentRequests.current = requestItems; setRequests(requestItems); setFavourites(saved); setError('') }
    }).catch(() => { if (active) setError('Your dashboard could not load. Check your connection and try again.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false; stopRequests() }
  }, [user, revision])
  const incoming = useMemo(() => requests.filter(x => x.ownerUid === user?.uid).sort((a, b) => b.createdAt - a.createdAt), [requests, user])
  const outgoing = useMemo(() => requests.filter(x => x.renterUid === user?.uid).sort((a, b) => b.createdAt - a.createdAt), [requests, user])
  const savedListings = listings.length || user ? favourites.map(id => listings.find(x => x.id === id)).filter((x): x is Listing => Boolean(x)) : []
  const handleStatus = async (id: string, status: RequestStatus) => {
    if (!user) return
    try {
      await changeRequestStatus(id, status, user)
      toast(status === 'accepted' ? 'Request accepted. You can now chat in RENTO.' : status === 'rejected' ? 'Request declined.' : status === 'completed' ? 'Rental marked complete.' : 'Request cancelled.')
      if (status === 'accepted') {
        const accepted = requests.find(request => request.id === id)
        if (accepted) setChatRequest({ ...accepted, status: 'accepted' })
      }
      if (status === 'completed' && chatRequest?.id === id) setChatRequest({ ...chatRequest, status: 'completed' })
      refresh()
    }
    catch (caught) { toast(caught instanceof Error ? caught.message : 'Could not update this request.', 'error') }
  }
  const resetDemo = () => {
    if (!user?.demo || !window.confirm('Restore the original fictional listings and request? This also clears demo favourites and feedback from this browser.')) return
    resetDemoState()
    refresh()
    toast('The demo workspace is back to its original sample data.')
  }
  if (!user) return <div className="gated-page container"><div className="gated-card"><div className="login-mark"><BrandMark /></div><span className="eyebrow">YOUR CAMPUS, YOUR CALL</span><h1>Your little <em>corner.</em></h1><p>Sign in to see your listings, incoming requests, favourites and the rentals you’ve asked about.</p><button className="button button-primary" onClick={openLogin}>Sign in to your dashboard <ArrowRight size={17} /></button><Link to="/explore" className="subtle-link">Browse without signing in <ArrowRight size={14} /></Link></div></div>
  return <div className="dashboard-page"><div className="container"><div className="dashboard-heading"><div className="breadcrumbs"><Link to="/">Home</Link><span>›</span><span>My dashboard</span></div><span className="eyebrow">YOUR CAMPUS ACTIVITY</span><h1>Good to see you, <em>{user.name.split(' ')[0]}.</em></h1><p>Your corner of the campus sharing shelf.</p></div>
    {user.demo && <div className="demo-banner"><span className="demo-banner-dot" />DEMO MODE <span>This data stays in this browser. Sample account · no student identity verified.</span>{!user.demo && null}</div>}
    {error && <div className="form-error-banner">{error}</div>}
    <div className="dashboard-layout"><aside className="dashboard-nav"><div className="dashboard-nav-profile">{user.photoURL ? <img src={user.photoURL} alt="" /> : <span className="avatar-initial large">{user.name.slice(0, 1)}</span>}<div><b>{user.name}</b><span>{user.email || 'Demo student account'}</span></div></div><nav>{tabs.map(item => <button key={item.id} className={activeTab === item.id ? 'active' : ''} onClick={() => choose(item.id)}>{item.icon}<span>{item.label}</span>{item.id === 'received' && incoming.filter(x => x.status === 'pending').length > 0 && <i className="nav-count">{incoming.filter(x => x.status === 'pending').length}</i>}</button>)}</nav><div className="dashboard-nav-campus"><MapPin size={14} /><span>Campus<br /><b>{import.meta.env.VITE_CAMPUS_NAME || 'PEC Chandigarh'}</b></span></div></aside>
      <section className="dashboard-content">{loading ? <div className="dashboard-loading"><span className="spinner" /> Fetching your campus activity…</div> : <>
        {activeTab === 'profile' && <div className="dashboard-tab"><div className="dashboard-tab-title"><div><span className="eyebrow">A LITTLE ABOUT YOU</span><h2>My profile</h2></div><span className="profile-status"><i />{user.demo ? 'Demo account' : 'Signed in'}</span></div><div className="profile-detail-card"><div className="profile-large-avatar">{user.photoURL ? <img src={user.photoURL} alt="" /> : user.name.slice(0, 1)}</div><div className="profile-detail-main"><span>DISPLAY NAME</span><h3>{user.name}</h3><span>EMAIL ADDRESS</span><b>{user.email || 'Not connected in this demo'}</b></div><div className="profile-detail-campus"><MapPin size={16} /><span>CAMPUS</span><b>{import.meta.env.VITE_CAMPUS_NAME || 'PEC Chandigarh'}</b></div></div><div className="campus-access-note"><ShieldCheck size={17} /><p><b>{user.demo ? 'This sample account does not verify campus access.' : 'Signed in with your connected Google account.'}</b><br />{user.demo ? 'Listings and requests are local demo data for this browser.' : 'Campus access is controlled by the configured server-side domain allowlist.'}</p></div><div className="profile-shortcuts"><button onClick={() => choose('listings')}><Package size={17} /><span><b>Your listings</b><small>{listings.length} total</small></span><ChevronRight size={16} /></button><button onClick={() => choose('received')}><Inbox size={17} /><span><b>Incoming requests</b><small>{incoming.filter(x => x.status === 'pending').length} waiting for a reply</small></span><ChevronRight size={16} /></button><button onClick={() => choose('sent')}><ShoppingBag size={17} /><span><b>Requests you sent</b><small>{outgoing.length} total</small></span><ChevronRight size={16} /></button></div>{user.demo && <button className="reset-demo-button" onClick={resetDemo}><RotateCcw size={13} /> Reset demo workspace</button>}</div>}
        {activeTab === 'listings' && <div className="dashboard-tab"><div className="dashboard-tab-title"><div><span className="eyebrow">GOOD THINGS YOU’VE SHARED</span><h2>My listings <span className="count-bubble">{listings.length}</span></h2></div><Link to="/list-item" className="button button-primary button-small"><span>+</span> List an item</Link></div>{listings.length ? <div className="my-listing-list">{listings.map(item => <div className="my-listing-row" key={item.id}><Link to={`/listing/${item.id}`} className="my-listing-image"><img src={item.images[0]} alt="" /></Link><div className="my-listing-info"><Link to={`/listing/${item.id}`}>{item.title}</Link><span>{item.category} <i>·</i> ₹{item.dailyPrice}/day</span><span className={`status-badge listing-${item.status}`}><i />{item.status}</span></div><div className="my-listing-requests"><b>{incoming.filter(x => x.listingId === item.id).length}</b><span>request{incoming.filter(x => x.listingId === item.id).length === 1 ? '' : 's'}</span></div><Link to={`/list-item?edit=${item.id}`} className="icon-button edit-listing" aria-label={`Edit ${item.title}`}><Pencil size={16} /></Link></div>)}</div> : <EmptyState icon={<Package />} title="You haven’t listed anything yet.">There may be something in your room that could be someone else’s one-day solution.</EmptyState>}</div>}
        {activeTab === 'sent' && <div className="dashboard-tab"><div className="dashboard-tab-title"><div><span className="eyebrow">YOUR RENTAL PLANS</span><h2>Requests I sent <span className="count-bubble">{outgoing.length}</span></h2></div><Link to="/explore" className="text-link">Find something <ArrowRight size={15} /></Link></div>{outgoing.length ? <div className="request-list">{outgoing.map(request => <RequestRow key={request.id} request={request} incoming={false} user={user} onStatus={(id, status) => void handleStatus(id, status)} onOpenChat={setChatRequest} />)}</div> : <EmptyState icon={<ShoppingBag />} title="Nothing borrowed yet.">Found something you need for a while? Send the owner a request and track it here.</EmptyState>}</div>}
        {activeTab === 'received' && <div className="dashboard-tab"><div className="dashboard-tab-title"><div><span className="eyebrow">THINGS COMING YOUR WAY</span><h2>Requests I received <span className="count-bubble">{incoming.length}</span></h2></div><span className="pending-counter">{incoming.filter(x => x.status === 'pending').length} waiting</span></div>{incoming.length ? <><div className="dashboard-inline-note"><Clock3 size={15} /><span>Accepting a request opens a private RENTO chat for pickup and return details. Keep contact details within the platform.</span></div><div className="request-list">{incoming.map(request => <RequestRow key={request.id} request={request} incoming user={user} onStatus={(id, status) => void handleStatus(id, status)} onOpenChat={setChatRequest} />)}</div></> : <EmptyState icon={<Inbox />} title="No requests to reply to.">When someone asks to rent one of your listed items, their request will appear here.</EmptyState>}</div>}
        {activeTab === 'saved' && <div className="dashboard-tab"><div className="dashboard-tab-title"><div><span className="eyebrow">A SHORTLIST FOR LATER</span><h2>My favourites <span className="count-bubble">{savedListings.length}</span></h2></div><Link to="/explore" className="text-link">Browse more <ArrowRight size={15} /></Link></div>{savedListings.length ? <div className="listing-grid saved-listing-grid">{savedListings.map(item => <ListingCard key={item.id} listing={item} favourite onFavourite={() => refresh()} />)}</div> : <EmptyState icon={<Heart />} title="Your shortlist is empty.">Tap the heart on an item you’d like to come back to and it will be waiting here.</EmptyState>}</div>}
      </>}</section>
    </div></div>{chatRequest && <RequestChat request={chatRequest} user={user} onClose={() => setChatRequest(null)} />}</div>
}
