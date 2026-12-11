import { ArrowLeft, ArrowRight, ClipboardCheck, Eye, Handshake, MapPin, MessageCircle, PackageX, ShieldAlert, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'

const guidance = [
  { icon: <Eye />, title: 'Take a moment to inspect it.', text: 'Check that the item powers on and that any parts you agreed on are included. Mention any scratches or quirks before the handoff.' },
  { icon: <MapPin />, title: 'Choose a clear handover plan.', text: 'Agree on a campus pickup spot and a time for both collection and return. Let someone you trust know your plan if that helps you feel comfortable.' },
  { icon: <ClipboardCheck />, title: 'Note the condition together.', text: 'A quick photo or short written note before and after use can prevent misunderstandings about the item’s condition.' },
  { icon: <Handshake />, title: 'Be explicit about the deposit.', text: 'Confirm the deposit amount, how it will be handled, and when it should be returned before agreeing to a request. RENTO does not collect or hold money.' },
  { icon: <MessageCircle />, title: 'Keep the details in RENTO chat.', text: 'Use the private request chat to coordinate pickup, return, and any plan changes. Phone numbers, emails, links, and social handles are blocked to protect your privacy.' },
  { icon: <PackageX />, title: 'Keep the shelf responsible.', text: 'Do not list weapons, dangerous materials, prohibited goods, or anything you do not have permission to share.' },
]

export default function SafetyPage() {
  return <div className="safety-page"><div className="container"><div className="breadcrumbs"><Link to="/">Home</Link><span>›</span><span>Community guidelines</span></div><section className="safety-hero"><div className="safety-hero-badge"><ShieldAlert size={25} /></div><span className="eyebrow">A FEW THOUGHTFUL GROUND RULES</span><h1>Good sharing feels<br /><em>good for everyone.</em></h1><p>RENTO helps students find one another. A clear, considerate conversation makes the handover work.</p><div className="safety-prototype-note"><TriangleAlert size={17} /><span>RENTO is an early prototype. It does not verify every student, inspect item quality, collect payment, offer insurance, or mediate disputes.</span></div></section>
    <section className="safety-guidance"><div className="safety-section-heading"><span className="eyebrow">BEFORE, DURING, AND AFTER</span><h2>Keep it <em>straightforward.</em></h2></div><div className="guidance-grid">{guidance.map((item, index) => <article className="guidance-card" key={item.title}><span className="guidance-number">0{index + 1}</span><div className="guidance-icon">{item.icon}</div><h3>{item.title}</h3><p>{item.text}</p></article>)}</div></section>
    <section className="report-support"><div className="support-mark"><ShieldAlert size={24} /></div><div><span className="eyebrow">SEE SOMETHING THAT NEEDS A SECOND LOOK?</span><h2>Help keep the shelf <em>thoughtful.</em></h2><p>You can report an individual listing from its details page. Reports are recorded as prototype feedback; they are not monitored by a live moderation team.</p></div><Link to="/explore" className="button button-primary">Explore the shelf <ArrowRight size={16} /></Link></section>
    <div className="safety-back"><Link to="/" className="text-link"><ArrowLeft size={15} /> Back to the homepage</Link></div></div></div>
}
