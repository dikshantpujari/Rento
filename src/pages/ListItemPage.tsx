import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, ImagePlus, Info, MapPin, ShieldCheck, Trash2, Upload, X } from 'lucide-react'
import { useApp } from '../context'
import { CATEGORIES, type Category, type Listing } from '../types'
import { getListing, removeListing, saveListing } from '../services/marketplace'
import { isDemoMode } from '../services/marketplace'
import { firebaseConfigured } from '../services/firebase'
import { sampleListings } from '../data/demo'
import { BrandMark } from '../components/SiteLayout'

const campusName = import.meta.env.VITE_CAMPUS_NAME || 'PEC Chandigarh'
const CONDITIONS = ['New', 'Like new', 'Very good', 'Good', 'Fair']

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const source = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      if (!context) { URL.revokeObjectURL(source); reject(new Error('Could not process this image.')); return }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(source)
      resolve(canvas.toDataURL('image/jpeg', 0.78))
    }
    image.onerror = () => { URL.revokeObjectURL(source); reject(new Error('This image could not be opened.')) }
    image.src = source
  })
}

export default function ListItemPage() {
  const { user, openLogin, toast, refresh } = useApp()
  const [params] = useSearchParams()
  const editId = params.get('edit') || undefined
  const [editing, setEditing] = useState<Listing | undefined>()
  const [loading, setLoading] = useState(Boolean(editId))
  const [busy, setBusy] = useState(false)
  const [busyLabel, setBusyLabel] = useState('')
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category>(CATEGORIES[0])
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [deposit, setDeposit] = useState('')
  const [condition, setCondition] = useState('Good')
  const [pickup, setPickup] = useState('')
  const [available, setAvailable] = useState(true)
  const [minDays, setMinDays] = useState('')
  const [maxDays, setMaxDays] = useState('')
  const [existingImages, setExistingImages] = useState<string[]>([])
  const [samplePhoto, setSamplePhoto] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [agreed, setAgreed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  useEffect(() => {
    if (!editId) return
    let active = true
    getListing(editId).then(item => {
      if (!active) return
      if (!item || item.ownerUid !== user?.uid) { setError('You can only edit a listing you own.'); return }
      setEditing(item); setTitle(item.title); setCategory(item.category); setDescription(item.description); setPrice(String(item.dailyPrice)); setDeposit(item.deposit ? String(item.deposit) : ''); setCondition(item.condition); setPickup(item.pickupArea); setAvailable(item.available); setMinDays(item.minDays ? String(item.minDays) : ''); setMaxDays(item.maxDays ? String(item.maxDays) : ''); setExistingImages(item.images); setSamplePhoto(Boolean(item.photosIllustrative))
    }).catch(() => setError('Could not load this listing for editing.')).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [editId, user])
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews])
  const totalPhotos = existingImages.length + files.length
  const previewImage = previews[0] || existingImages[0] || sampleListings.find(item => item.category === category)?.images[0] || sampleListings[0].images[0]
  const previewIsIllustrative = !previews.length && (!existingImages.length || samplePhoto)
  const formInvalid = !title.trim() || !description.trim() || !price || Number(price) <= 0 || !deposit || Number(deposit) > 500000 || !pickup.trim() || totalPhotos === 0 || (!editing && !agreed)
  const setErrorValue = (value: string) => setError(value)
  const selectFiles = (selected: FileList | null) => {
    if (!selected) return
    const additions = Array.from(selected)
    const invalid = additions.find(file => !file.type.startsWith('image/') || file.size > 5 * 1024 * 1024)
    if (invalid) { setErrorValue('Photos must be images smaller than 5 MB each.'); return }
    if (totalPhotos + additions.length > 5) { setErrorValue('Add up to 5 item photos.'); return }
    setFiles(x => [...x, ...additions]); setPreviews(x => [...x, ...additions.map(file => URL.createObjectURL(file))]); setErrorValue('')
  }
  const removePhoto = (index: number, isExisting: boolean) => {
    if (isExisting) { setExistingImages(x => x.filter((_, i) => i !== index)); if (samplePhoto && index === 0) setSamplePhoto(false) }
    else { const fileIndex = index - existingImages.length; setFiles(x => x.filter((_, i) => i !== fileIndex)); setPreviews(x => x.filter((_, i) => i !== fileIndex)) }
  }
  const save = async (status: 'published' | 'draft') => {
    setError('')
    if (!user) { openLogin(); return }
    if (status === 'published' && !agreed && !editing) { setError('Please agree to the community guidelines before publishing.'); return }
    if (!title.trim() || !description.trim() || Number(price) <= 0 || !pickup.trim()) { setError('Add a title, description, positive daily price, and pickup area.'); return }
    if (!deposit || Number(deposit) > 500000) { setError('Enter a security deposit from ₹0 to ₹5,00,000. Enter ₹0 if you do not need a deposit.'); return }
    if (!totalPhotos) { setError('Add at least one clear photo of your item.'); return }
    const minimum = minDays ? Number(minDays) : undefined
    const maximum = maxDays ? Number(maxDays) : undefined
    if ((minimum && minimum < 1) || (maximum && maximum < 1) || (minimum && maximum && maximum < minimum)) { setError('Check the rental duration limits. Maximum duration must be at least the minimum.'); return }
    setBusy(true); setBusyLabel(files.length ? `Preparing ${files.length} photo${files.length > 1 ? 's' : ''}…` : 'Saving your listing…')
    try {
      const images = isDemoMode() && files.length ? await Promise.all(files.map(compressImage)) : existingImages
      const payload: Omit<Listing, 'id' | 'createdAt'> = {
        ownerUid: user.uid, ownerName: user.name, ownerPhoto: user.photoURL, title: title.trim(), description: description.trim(), category,
        dailyPrice: Math.round(Number(price)), deposit: deposit ? Math.max(0, Math.round(Number(deposit))) : 0,
        condition, pickupArea: pickup.trim(), campus: campusName, images: [...images, ...(!images.length ? [] : [])], available,
        minDays: minimum, maxDays: maximum, status, photosIllustrative: samplePhoto && files.length === 0, demo: user.demo,
      }
      setBusyLabel(firebaseConfigured && files.length ? 'Uploading photos and saving…' : status === 'draft' ? 'Saving draft…' : 'Publishing…')
      const id = await saveListing(payload, files, editId)
      refresh()
      if (status === 'draft') { toast('Draft saved on this device.'); navigate('/dashboard?tab=listings') }
      else { toast(isDemoMode() ? 'Sample listing published in this browser.' : 'Listing published to the marketplace.'); navigate(`/listing/${id}`) }
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'We couldn’t save your listing. Please try again.') }
    finally { setBusy(false); setBusyLabel('') }
  }
  const unpublish = async () => {
    if (!editId || !editing) return
    if (!window.confirm('Unpublish this item? Students will no longer see it in Explore.')) return
    setBusy(true)
    try { await removeListing(editId); refresh(); toast('This listing is now unavailable.'); navigate('/dashboard?tab=listings') }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not unpublish this listing.') }
    finally { setBusy(false) }
  }
  if (loading) return <div className="detail-loading container"><span className="spinner" /> Loading your listing…</div>
  if (!user) return <div className="gated-page container"><div className="gated-card"><div className="login-mark"><BrandMark /></div><span className="eyebrow">A GOOD THING TO SHARE?</span><h1>It starts with <em>you.</em></h1><p>Sign in to create a listing and manage your rental requests. One account works for both sides.</p><button className="button button-primary" onClick={openLogin}>Sign in to continue <ArrowRight size={17} /></button><Link to="/explore" className="subtle-link">Look around first <ArrowRight size={14} /></Link></div></div>
  return <div className="listing-form-page"><div className="container"><div className="breadcrumbs"><Link to="/">Home</Link><span>›</span><Link to="/dashboard?tab=listings">My listings</Link><span>›</span><span>{editing ? 'Edit item' : 'List an item'}</span></div><div className="listing-form-header"><div><span className="eyebrow">LET YOUR THINGS GET OUT MORE</span><h1>{editing ? <>A little <em>freshening up.</em></> : <>List a <em>good thing.</em></>}</h1><p>Set your own terms. Students can find your listing and ask for the dates they need.</p></div><div className="form-header-note"><MapPin size={15} /><span>LISTING IN<br /><b>{campusName.toUpperCase()}</b></span></div></div>
    <div className="listing-form-layout"><form className="listing-form" onSubmit={event => event.preventDefault()}>
      <section className="form-section"><div className="form-section-head"><span>01</span><div><h2>Tell us about it</h2><p>Clear details help someone know it’s the right thing for them.</p></div></div><div className="form-fields-grid"><label className="form-label span-2">Item name <span>REQUIRED</span><input value={title} onChange={e => setTitle(e.target.value)} maxLength={90} placeholder="e.g. Scientific calculator with case" /></label><label className="form-label">Category <select value={category} onChange={e => setCategory(e.target.value as Category)}>{CATEGORIES.map(x => <option key={x}>{x}</option>)}</select></label><label className="form-label">Condition <select value={condition} onChange={e => setCondition(e.target.value)}>{CONDITIONS.map(x => <option key={x}>{x}</option>)}</select></label><label className="form-label span-2">A useful description <span>REQUIRED</span><textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={1200} rows={5} placeholder="What comes with it? Any quirks someone should know about?" /><small>{description.length} / 1,200</small></label></div></section>
      <section className="form-section"><div className="form-section-head"><span>02</span><div><h2>Make the numbers clear</h2><p>Set an amount that feels fair for the time it’s used.</p></div></div><div className="form-fields-grid"><label className="form-label">Day rate <span>REQUIRED</span><div className="currency-input"><span>₹</span><input value={price} onChange={e => setPrice(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} inputMode="numeric" placeholder="100" /></div></label><label className="form-label">Security deposit <span>REQUIRED</span><div className="currency-input"><span>₹</span><input value={deposit} onChange={e => setDeposit(e.target.value.replace(/[^\d]/g, '').slice(0, 6))} inputMode="numeric" placeholder="0" min="0" max="500000" aria-describedby="security-deposit-help" /></div><small id="security-deposit-help">Refundable amount. Enter ₹0 if you do not need one (up to ₹5,00,000).</small></label><label className="form-label">Minimum rental <span>OPTIONAL · DAYS</span><input value={minDays} onChange={e => setMinDays(e.target.value.replace(/[^\d]/g, '').slice(0, 2))} inputMode="numeric" placeholder="No minimum" /></label><label className="form-label">Maximum rental <span>OPTIONAL · DAYS</span><input value={maxDays} onChange={e => setMaxDays(e.target.value.replace(/[^\d]/g, '').slice(0, 2))} inputMode="numeric" placeholder="No maximum" /></label></div><div className="form-info"><Info size={15} /><p>Rental amount = day rate × billable days. The deposit is shown separately and is arranged directly between students. RENTO does not collect payments.</p></div></section>
      <section className="form-section"><div className="form-section-head"><span>03</span><div><h2>Where can it be picked up?</h2><p>Choose a comfortable public campus spot and agree on a time later.</p></div></div><div className="form-fields-grid"><label className="form-label">Campus <input value={campusName} disabled /></label><label className="form-label">Pickup area <span>REQUIRED</span><input value={pickup} onChange={e => setPickup(e.target.value)} placeholder="e.g. Library entrance" /></label></div><label className="availability-check"><input type="checkbox" checked={available} onChange={e => setAvailable(e.target.checked)} /><span className="check-box">{available && <Check size={15} />}</span><span><b>Available for new requests</b><small>Turn this off if the item is temporarily out with someone.</small></span></label></section>
      <section className="form-section"><div className="form-section-head"><span>04</span><div><h2>Show it at its best</h2><p>Add up to five clear item photos. JPG, PNG, or WebP · up to 5 MB each.</p></div></div><div className="photo-upload-grid">{existingImages.map((src, i) => <div className="uploaded-photo" key={`old-${i}`}><img src={src} alt={samplePhoto && i === 0 ? 'Illustrative sample photo' : `Current listing photo ${i + 1}`} /><button type="button" aria-label="Remove photo" onClick={() => removePhoto(i, true)}><X size={15} /></button>{i === 0 && <span>{samplePhoto ? 'ILLUSTRATIVE' : 'COVER'}</span>}</div>)}{previews.map((src, i) => <div className="uploaded-photo" key={src}><img src={src} alt={`Selected photo ${i + 1}`} /><button type="button" aria-label="Remove photo" onClick={() => removePhoto(i + existingImages.length, false)}><X size={15} /></button>{i === 0 && !existingImages.length && <span>COVER</span>}</div>)}{totalPhotos < 5 && !samplePhoto && <button type="button" className="upload-tile" onClick={() => inputRef.current?.click()}><span className="upload-icon"><ImagePlus size={21} /></span><b>Add photos</b><small>Up to 5 images</small><input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e => { selectFiles(e.target.files); e.currentTarget.value = '' }} /></button>}{isDemoMode() && totalPhotos === 0 && <button type="button" className="upload-tile sample-photo-tile" onClick={() => { const photo = sampleListings.find(item => item.category === category) ?? sampleListings[0]; setExistingImages([photo.images[0]]); setSamplePhoto(true); setError('') }}><span className="upload-icon"><ImagePlus size={21} /></span><b>Use sample photo</b><small>Clearly marked illustrative</small></button>}</div>{!totalPhotos && <p className="photo-upload-hint"><Info size={14} /> An item needs at least one image before you can publish.</p>}</section>
      {!editing && <label className="guideline-agreement"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} /><span className="check-box">{agreed && <Check size={15} />}</span><span>I agree to follow the <Link to="/safety" target="_blank">community rental guidelines</Link> and only list items I’m allowed to share.</span></label>}
      {error && <div className="form-error-banner" role="alert">{error}</div>}
      <div className="form-actions">{editing && <button type="button" className="button button-danger-quiet" onClick={() => void unpublish()} disabled={busy}><Trash2 size={15} /> Unpublish</button>}<div className="form-action-spacer" />{!editing && <button type="button" className="button button-outline" onClick={() => void save('draft')} disabled={busy || formInvalid}>Save draft</button>}<button type="button" className="button button-primary" onClick={() => void save('published')} disabled={busy || formInvalid}>{busy ? <><span className="button-spinner" />{busyLabel}</> : <>{editing ? 'Save changes' : 'Publish listing'} <ArrowRight size={16} /></>}</button></div>
    </form><aside className="listing-preview-panel"><div className="preview-top"><span className="eyebrow">A FIRST LOOK</span><span className="preview-live-dot"><i /> PREVIEW</span></div><div className="preview-card"><div className="preview-card-photo"><img src={previewImage} alt={previewIsIllustrative ? 'Illustrative sample image for preview' : 'Preview of your item photo'} />{previewIsIllustrative && <small className="preview-illustrative">ILLUSTRATIVE PHOTO</small>}<span>{category}</span></div><div className="preview-card-body"><h3>{title || 'Your item name goes here'}</h3><p><MapPin size={13} />{pickup || 'Your pickup area'}</p><div className="preview-card-rate"><b>₹{price || '—'}</b><span> / day</span></div><div className="preview-card-deposit">₹{deposit || '—'} refundable security deposit</div></div></div><div className="preview-explainer"><div className="preview-explainer-icon"><Info size={16} /></div><p>This is how your listing will look in the campus marketplace. Add your own item photo or use a marked sample image for this demo.</p></div><div className="preview-reassurance"><ShieldCheck size={17} /><span>Use clear photos and be upfront about condition. It makes the handoff easier for everyone.</span></div>{firebaseConfigured && <div className="firebase-upload-note"><Upload size={15} /> Photos are stored in Firebase Storage when configured.</div>}</aside></div>
    </div></div>
}
