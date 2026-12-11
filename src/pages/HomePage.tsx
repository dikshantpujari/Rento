import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDownRight, ArrowRight, ArrowUpRight, BadgeIndianRupee, Bike, BookOpenCheck, Camera, HandCoins, MapPin, Music2, PackageCheck, PencilRuler, PlugZap, Search, ShieldCheck, Wrench, Cpu } from 'lucide-react'
import { useApp } from '../context'
import { getFavourites, getListings } from '../services/marketplace'
import type { Listing } from '../types'
import { CATEGORIES } from '../types'
import { ListingCard } from '../components/ListingCard'
import { SearchBar } from '../components/SiteLayout'

const campusName = import.meta.env.VITE_CAMPUS_NAME || 'PEC Chandigarh'

const icons = [<Cpu />, <BookOpenCheck />, <Camera />, <Wrench />, <Bike />, <Music2 />, <PencilRuler />, <PlugZap />]

export default function HomePage() {
  const { user, openLogin, revision } = useApp()
  const [listings, setListings] = useState<Listing[]>([])
  const [favourites, setFavourites] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  useEffect(() => {
    let active = true
    Promise.all([getListings(user), getFavourites(user)]).then(([items, saved]) => {
      if (active) { setListings(items.filter(x => x.status === 'published' && x.available)); setFavourites(saved); setError('') }
    }).catch(() => { if (active) setError('Listings could not be loaded. Please check your connection and try again.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user, revision])
  const search = (value: string) => navigate(`/explore?q=${encodeURIComponent(value)}`)
  const featured = listings.slice(0, 4)
  return <>
    <section className="hero-section">
      <div className="hero-grain" />
      <div className="hero-inner container">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="kicker-dots"><i /><i /><i /></span>THE CAMPUS RENTAL CLUB <span className="kicker-line" /></div>
          <h1><span className="hero-headline-line">Why buy it when</span><span className="hero-headline-line">you can <span className="hero-rent">rent it<span className="hero-period">?</span></span></span></h1>
          <p className="hero-description">Find what you need for class, the weekend, or a one-off project — from students who are just down the hall.</p>
          <SearchBar onSubmit={search} placeholder="Try “calculator” or “camera”" />
          <div className="hero-actions"><button className="button button-primary" onClick={() => navigate('/explore')}>Explore rentals <ArrowRight size={17} /></button><button className="button button-text" onClick={() => user ? navigate('/list-item') : openLogin()}>Have something to share? <span>List an item</span><ArrowUpRight size={15} /></button></div>
          <div className="hero-trust"><ShieldCheck size={15} /><span>Borrow for a day. <strong>Share it for the next one.</strong></span><span className="hero-trust-dot">·</span><span className="hero-pin"><MapPin size={13} /> {campusName} prototype</span></div>
        </div>
        <div className="hero-art" aria-label="Sample campus rental listings">
          <div className="hero-art-corner">GOOD THINGS<br />GET SHARED <ArrowDownRight size={15} /></div>
          <div className="hero-photo hero-photo-main"><img src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85" alt="Representative camera photo" /><span className="photo-caption"><Camera size={14} /> For the moments worth keeping</span></div>
          <div className="hero-photo hero-photo-small"><img src="https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=650&q=82" alt="Representative bicycle photo" /><span className="small-photo-label">SATURDAY PLANS?<br /><b>Already sorted.</b></span></div>
          <span className="hero-star star-one">✳</span><span className="hero-star star-two">✳</span>
        </div>
      </div>
      <div className="hero-bottom-line"><div className="container hero-bottom-inner"><span>less buying. more trying.</span><span className="bottom-center"><i /> A LITTLE SHARED IS A LOT MORE USEFUL <i /></span><span>your campus has it</span></div></div>
    </section>

    <section className="intro-strip"><div className="container intro-strip-inner"><div className="intro-copy"><span className="eyebrow">WHAT IS RENTO?</span><p>A lending shelf for campus life.<br /><strong>Borrow good stuff. Pass it on.</strong></p></div><div className="intro-stat"><span className="intro-stat-number">01</span><span>Choose from <b>useful student-owned things</b></span></div><div className="intro-stat"><span className="intro-stat-number">02</span><span>Rent for only <b>the time you need</b></span></div><div className="intro-stat"><span className="intro-stat-number">03</span><span>Make your own things <b>go a little further</b></span></div></div></section>

    <section className="section categories-section" id="categories"><div className="container"><div className="section-heading"><div><span className="eyebrow">A LITTLE OF EVERYTHING</span><h2>What do you need<br /><em>for a little while?</em></h2></div><button className="text-link" onClick={() => navigate('/explore')}>All rentals <ArrowUpRight size={16} /></button></div>
      <div className="category-grid">{CATEGORIES.map((category, index) => <button className={`category-tile category-${index}`} key={category} onClick={() => navigate(`/explore?category=${encodeURIComponent(category)}`)}><span className="category-icon">{icons[index]}</span><span className="category-label">{category}</span><ArrowUpRight size={16} className="category-arrow" /></button>)}</div>
    </div></section>

    <section className="section featured-section"><div className="container"><div className="section-heading featured-heading"><div><span className="eyebrow">THE GOOD SHARING SHELF <span className="demo-pill">SAMPLE LISTINGS</span></span><h2>Things worth<br /><em>borrowing.</em></h2></div><button className="text-link" onClick={() => navigate('/explore')}>See all items <ArrowUpRight size={16} /></button></div>
      {loading ? <div className="loading-grid">{[1, 2, 3, 4].map(x => <div className="skeleton-card" key={x}><div /><span /><i /></div>)}</div> : error ? <div className="inline-error"><p>{error}</p><button onClick={() => location.reload()}>Try again</button></div> : featured.length ? <div className="listing-grid">{featured.map(item => <ListingCard key={item.id} listing={item} favourite={favourites.includes(item.id)} onFavourite={() => setFavourites(current => current.includes(item.id) ? current.filter(x => x !== item.id) : [...current, item.id])} />)}</div> : <div className="empty-inline"><PackageCheck /><p>Nothing is listed here just yet. Check back soon.</p></div>}
    </div></section>

    <section className="how-section" id="how-it-works"><div className="container how-layout"><div className="how-intro"><span className="eyebrow">LESS SHOPPING. MORE GETTING ON WITH IT.</span><h2>Borrowing should<br />be <em>the easy part.</em></h2><p>No giant commitment for the one time you need a thing. Just a simple request, a campus pickup, and something useful when you need it.</p><Link to="/safety" className="text-link">A few thoughtful ground rules <ArrowUpRight size={16} /></Link></div><div className="steps-list"><div className="step-row"><span className="step-index">01</span><div className="step-icon"><Search size={20} /></div><div><h3>Find your thing</h3><p>Browse useful gear listed by students in your campus community.</p></div><span className="step-small-note">NO ENDLESS SCROLL</span></div><div className="step-row"><span className="step-index">02</span><div className="step-icon"><BadgeIndianRupee size={20} /></div><div><h3>Pick your dates</h3><p>See the day rate, refundable deposit, and estimated total up front.</p></div><span className="step-small-note">CLEAR PRICING</span></div><div className="step-row"><span className="step-index">03</span><div className="step-icon"><ArrowRight size={20} /></div><div><h3>Ask the owner</h3><p>Send a request. The owner can accept or decline those dates.</p></div><span className="step-small-note">YOUR CALL, TOGETHER</span></div><div className="step-row"><span className="step-index">04</span><div className="step-icon"><PackageCheck size={20} /></div><div><h3>Pick up. Pass it back.</h3><p>Agree on the handover directly and return it ready for its next outing.</p></div><span className="step-small-note">THE SHARING CIRCLE</span></div></div></div></section>

    <section className="owner-banner-section"><div className="container"><div className="owner-banner"><div className="owner-banner-stamp"><HandCoins size={23} /><span>A GOOD THING<br />SHARED GOES<br />A LONG WAY</span></div><div className="owner-banner-copy"><span className="eyebrow">THE OTHER SIDE OF THE SHELF</span><h2>Your cupboard called.<br /><em>It has a side hustle.</em></h2><p>List what you already own, set your own day rate, and decide who gets to borrow it.</p></div><button className="button button-dark" onClick={() => user ? navigate('/list-item') : openLogin()}>List something you own <ArrowRight size={17} /></button><div className="owner-doodle">↗</div></div></div></section>

    <section className="trust-section"><div className="container trust-inner"><div className="trust-mark"><ShieldCheck size={26} /><span>REAL TALK,<br /><b>GOOD SHARING.</b></span></div><div><span className="eyebrow">A CAMPUS-SIZED IDEA</span><h2>Start with a conversation.<br /><em>Keep it considerate.</em></h2><p>RENTO helps students find one another. It doesn’t inspect items, hold payments, or guarantee a handover. Agree on pickup, condition, and any deposit together before you say yes.</p></div><Link to="/safety" className="trust-link">Our safety notes <ArrowUpRight size={16} /></Link></div></section>
    <section className="closing-strip"><div className="container closing-strip-inner"><span>have something handy?</span><div><b>Let it have another life.</b> <ArrowRight size={15} /></div><button onClick={() => user ? navigate('/list-item') : openLogin()}>List an item <ArrowUpRight size={15} /></button></div></section>
  </>
}

