import { Heart, MapPin, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Listing } from '../types'
import { useApp } from '../context'
import { toggleFavourite } from '../services/marketplace'

function Image({ src, alt }: { src: string; alt: string }) {
  return <img src={src} alt={alt} loading="lazy" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />
}

export function ListingCard({ listing, favourite = false, onFavourite }: { listing: Listing; favourite?: boolean; onFavourite?: () => void }) {
  const { user, openLogin, toast, refresh } = useApp()
  const save = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!user) { openLogin(); return }
    try {
      await toggleFavourite(user, listing.id)
      onFavourite?.()
      refresh()
      toast(favourite ? 'Removed from saved items.' : 'Saved for later.')
    } catch (error) { toast(error instanceof Error ? error.message : 'Could not save this listing.', 'error') }
  }
  return <article className="listing-card">
    <div className="listing-image-wrap">
      <Link to={`/listing/${listing.id}`} className="image-link" aria-label={`View ${listing.title}`}><Image src={listing.images[0]} alt={`Representative photo of ${listing.title}`} /></Link>
      <span className="image-tag">{listing.category}</span>
      <button className={`icon-button favourite-button ${favourite ? 'is-favourite' : ''}`} onClick={save} aria-label={favourite ? 'Remove from favourites' : 'Add to favourites'}><Heart size={18} fill={favourite ? 'currentColor' : 'none'} /></button>
    </div>
    <div className="listing-card-content">
      <div className="listing-title-line"><Link to={`/listing/${listing.id}`} className="listing-title">{listing.title}</Link><ArrowUpRight size={16} className="arrow-muted" /></div>
      <div className="listing-meta"><MapPin size={13} /><span>{listing.pickupArea}</span><span className="meta-dot">·</span><span>{listing.ownerName}</span></div>
      <div className="listing-card-bottom"><div className="listing-price"><strong>₹{listing.dailyPrice}</strong><span>/ day</span></div><span className={`availability ${listing.available ? 'available' : 'unavailable'}`}><i />{listing.available ? 'Available' : 'Unavailable'}</span></div>
    </div>
  </article>
}
