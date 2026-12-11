import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownWideNarrow, ArrowUpDown, FilterX, Search, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../context'
import { CATEGORIES, type Listing } from '../types'
import { getFavourites, getListings } from '../services/marketplace'
import { ListingCard } from '../components/ListingCard'

const PAGE_SIZE = 9

export default function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const { user, revision } = useApp()
  const [listings, setListings] = useState<Listing[]>([])
  const [favourites, setFavourites] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const query = params.get('q') || ''
  const category = params.get('category') || ''
  const min = params.get('min') || ''
  const max = params.get('max') || ''
  const sort = params.get('sort') || 'newest'
  const availableOnly = params.get('available') !== 'false'
  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([getListings(user), getFavourites(user)]).then(([items, saved]) => {
      if (active) { setListings(items); setFavourites(saved); setError('') }
    }).catch(() => { if (active) setError('We couldn’t load the marketplace. Check your connection and try again.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user, revision])
  useEffect(() => setVisible(PAGE_SIZE), [query, category, min, max, sort, availableOnly])
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    setParams(next, { replace: true })
  }
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    const rows = listings.filter(x => x.status === 'published' && (!availableOnly || x.available))
      .filter(x => !category || x.category === category)
      .filter(x => !term || `${x.title} ${x.description} ${x.category}`.toLocaleLowerCase().includes(term))
      .filter(x => !min || x.dailyPrice >= Number(min))
      .filter(x => !max || x.dailyPrice <= Number(max))
    return rows.sort((a, b) => sort === 'low' ? a.dailyPrice - b.dailyPrice : sort === 'high' ? b.dailyPrice - a.dailyPrice : b.createdAt - a.createdAt)
  }, [listings, query, category, min, max, sort, availableOnly])
  const clear = () => setParams(new URLSearchParams())
  return <div className="marketplace-page"><div className="marketplace-top"><div className="container"><div className="breadcrumbs"><Link to="/">Home</Link><span>›</span><span>Explore rentals</span></div><div className="marketplace-title-row"><div><span className="eyebrow">THE CAMPUS SHARING SHELF</span><h1>Find your <em>next useful thing.</em></h1><p>Borrow for the day, the weekend, or just long enough to get it done.</p></div><div className="result-count"><strong>{loading ? '—' : filtered.length.toString().padStart(2, '0')}</strong><span>good things<br />to borrow</span></div></div><label className="market-search"><Search size={19} /><input value={query} placeholder="Search items, categories, or what you're working on" aria-label="Search listings" onChange={event => update('q', event.target.value)} /><span>Press enter to search</span></label></div></div>
    <div className="container marketplace-content"><aside className="filter-panel"><div className="filter-head"><div><SlidersHorizontal size={17} /><strong>Make it yours</strong></div>{(category || min || max || query || sort !== 'newest' || !availableOnly) && <button onClick={clear}>Reset</button>}</div>
      <div className="filter-group"><label>Category</label><select value={category} onChange={e => update('category', e.target.value)}><option value="">All categories</option>{CATEGORIES.map(x => <option key={x}>{x}</option>)}</select></div>
      <div className="filter-group"><label>Daily price</label><div className="price-inputs"><div><span>₹</span><input inputMode="numeric" value={min} onChange={e => update('min', e.target.value.replace(/\D/g, ''))} placeholder="Min" aria-label="Minimum daily price" /></div><i>to</i><div><span>₹</span><input inputMode="numeric" value={max} onChange={e => update('max', e.target.value.replace(/\D/g, ''))} placeholder="Max" aria-label="Maximum daily price" /></div></div></div>
      <div className="filter-group"><label>Sort by</label><select value={sort} onChange={e => update('sort', e.target.value)}><option value="newest">Newest first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
      <label className="availability-toggle"><input type="checkbox" checked={availableOnly} onChange={e => update('available', e.target.checked ? '' : 'false')} /><span className="toggle-track"><i /></span><span>Available now</span></label>
      <div className="filter-note"><span>NOTE TO SELF</span><p>These are sample listings for the prototype. Always confirm availability with the owner.</p></div>
    </aside>
    <section className="results-panel"><div className="results-toolbar"><span>{loading ? 'Finding the good stuff…' : <><strong>{filtered.length}</strong> {filtered.length === 1 ? 'item' : 'items'} {category ? <>in <b>{category}</b></> : 'around your campus'}</>}</span><span className="sample-note"><i /> Campus demo listings</span></div>
      {loading ? <div className="listing-grid">{[1, 2, 3, 4, 5, 6].map(i => <div className="skeleton-card" key={i}><div /><span /><i /></div>)}</div> : error ? <div className="empty-results"><div className="empty-results-icon"><FilterX /></div><h2>Couldn’t reach the shelf.</h2><p>{error}</p><button className="button button-primary" onClick={() => location.reload()}>Try again</button></div> : filtered.length ? <><div className="listing-grid">{filtered.slice(0, visible).map(item => <ListingCard key={item.id} listing={item} favourite={favourites.includes(item.id)} onFavourite={() => setFavourites(current => current.includes(item.id) ? current.filter(x => x !== item.id) : [...current, item.id])} />)}</div>{visible < filtered.length && <div className="load-more-row"><button className="button button-outline" onClick={() => setVisible(x => x + PAGE_SIZE)}>Show more things <ArrowDownWideNarrow size={16} /></button><span>Showing {Math.min(visible, filtered.length)} of {filtered.length}</span></div>}</> : <div className="empty-results"><div className="empty-results-icon"><ArrowUpDown /></div><span className="eyebrow">NOTHING ON THE SHELF (YET)</span><h2>Those filters are a little too good.</h2><p>Try a different search or clear things back to the full campus shelf.</p><button className="button button-primary" onClick={clear}>Clear all filters <FilterX size={16} /></button></div>}
    </section></div></div>
}
