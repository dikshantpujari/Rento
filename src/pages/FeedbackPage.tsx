import { useState } from 'react'
import { ArrowRight, Check, MessageCircleHeart, Send, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../context'
import { submitFeedback } from '../services/marketplace'
import { readDemoState } from '../data/demoStore'
import { CATEGORIES, type Feedback } from '../types'
import { firebaseConfigured } from '../services/firebase'

export default function FeedbackPage() {
  const { user, openLogin, toast } = useApp()
  const [ease, setEase] = useState('')
  const [use, setUse] = useState('')
  const [concerns, setConcerns] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [missing, setMissing] = useState('')
  const [improve, setImprove] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [responses, setResponses] = useState(readDemoState().feedback.length)
  const [error, setError] = useState('')
  const toggleCategory = (item: string) => setCategories(value => value.includes(item) ? value.filter(x => x !== item) : [...value, item])
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!ease || !use || !concerns.trim() || !categories.length || !missing.trim() || !improve.trim()) { setError('Please answer each question so the team can learn from your feedback.'); return }
    setBusy(true); setError('')
    const feedback: Feedback = { ease, use, concerns: concerns.trim(), categories, missing: missing.trim(), improve: improve.trim(), createdAt: Date.now(), userUid: user?.uid }
    try {
      await submitFeedback(feedback)
      setSubmitted(true)
      if (!firebaseConfigured) setResponses(readDemoState().feedback.length)
      toast('Thanks — your prototype feedback was recorded.')
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Feedback could not be saved. Please try again.') }
    finally { setBusy(false) }
  }
  return <div className="feedback-page"><div className="container"><div className="breadcrumbs"><Link to="/">Home</Link><span>›</span><span>Prototype feedback</span></div><div className="feedback-hero"><div className="feedback-hero-icon"><MessageCircleHeart size={23} /></div><span className="eyebrow">A SMALL PROTOTYPE. A LOT TO LEARN.</span><h1>Tell us what you <em>actually think.</em></h1><p>We’re exploring whether a campus rental shelf would be useful. Honest feedback — including “I wouldn’t use this” — helps shape what comes next.</p><div className="feedback-context"><Sparkles size={16} /><span>Take a spin around the prototype first. Then tell us what felt useful, unclear, or missing.</span></div></div>
    <div className="feedback-layout"><form className="feedback-form" onSubmit={event => void submit(event)}>
      {submitted ? <div className="feedback-thanks"><div className="feedback-thanks-icon"><Check size={28} /></div><span className="eyebrow">THANK YOU FOR THE HONESTY</span><h2>Your feedback is<br /><em>part of the prototype.</em></h2><p>We’ve recorded this response{!firebaseConfigured ? ' in this browser' : ''}. That helps us learn what deserves a closer look.</p><div className="feedback-count"><strong>{firebaseConfigured ? '✓' : String(responses).padStart(2, '0')}</strong><span>{firebaseConfigured ? 'response saved to the connected database' : 'responses recorded in this browser'}</span></div><button type="button" className="button button-outline" onClick={() => { setSubmitted(false); setEase(''); setUse(''); setConcerns(''); setCategories([]); setMissing(''); setImprove('') }}>Share another response <ArrowRight size={16} /></button></div> : <>
        <div className="feedback-question"><span className="question-index">01</span><div className="question-content"><h2>Was it easy to find an item?</h2><div className="choice-row">{['Very easy', 'Mostly easy', 'A bit tricky', 'I got stuck'].map(item => <button type="button" className={`choice-button ${ease === item ? 'selected' : ''}`} key={item} onClick={() => setEase(item)}>{item}</button>)}</div></div></div>
        <div className="feedback-question"><span className="question-index">02</span><div className="question-content"><h2>Would you use a campus rental platform?</h2><div className="choice-row">{['Yes, definitely', 'Maybe', 'Probably not', 'Not sure'].map(item => <button type="button" className={`choice-button ${use === item ? 'selected' : ''}`} key={item} onClick={() => setUse(item)}>{item}</button>)}</div></div></div>
        <div className="feedback-question"><span className="question-index">03</span><div className="question-content"><h2>What would stop you from renting from another student?</h2><p>Trust, condition, timing, price, something else?</p><textarea value={concerns} onChange={event => setConcerns(event.target.value)} maxLength={800} placeholder="The thing I’d want to know before renting is…" /></div></div>
        <div className="feedback-question"><span className="question-index">04</span><div className="question-content"><h2>Which categories matter most to you?</h2><p>Choose all that you might borrow.</p><div className="category-checkboxes">{CATEGORIES.map(item => <label key={item} className={categories.includes(item) ? 'checked' : ''}><input type="checkbox" checked={categories.includes(item)} onChange={() => toggleCategory(item)} /><span className="check-box">{categories.includes(item) && <Check size={13} />}</span>{item}</label>)}</div></div></div>
        <div className="feedback-question"><span className="question-index">05</span><div className="question-content"><h2>What feature is missing?</h2><textarea value={missing} onChange={event => setMissing(event.target.value)} maxLength={600} placeholder="One thing I expected to see was…" /></div></div>
        <div className="feedback-question"><span className="question-index">06</span><div className="question-content"><h2>What should we improve first?</h2><textarea value={improve} onChange={event => setImprove(event.target.value)} maxLength={600} placeholder="If you could change one thing…" /></div></div>
        {!user && <div className="feedback-anonymous"><span><MessageCircleHeart size={16} /> You can share feedback without signing in.</span><button type="button" onClick={openLogin}>Sign in <ArrowRight size={13} /></button></div>}
        {error && <div className="form-error-banner" role="alert">{error}</div>}
        <div className="feedback-submit-row"><span><span className="required-dot" />All six prompts are required</span><button className="button button-primary" disabled={busy}>{busy ? 'Recording…' : 'Send my feedback'} <Send size={15} /></button></div>
      </>}
    </form><aside className="feedback-aside"><div className="feedback-aside-note"><span className="eyebrow">WHY THIS PAGE EXISTS</span><h3>Prototype first.<br /><em>Learn from people.</em></h3><p>This project is being built for a student entrepreneurship activity. Your answers are feedback on an early prototype, not a review of a live rental service.</p><div className="feedback-aside-rule"/><span className="feedback-aside-foot">No reviews are shown as customer testimonials. No feedback has been fabricated.</span></div><div className="feedback-aside-quote"><span>“</span><p>The useful thing to learn is what <em>you’d change.</em></p><i>— THE RENTO TEAM</i></div></aside></div></div></div>
}
