import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LockKeyhole, Send, ShieldCheck, X } from 'lucide-react'
import { sendRequestMessage, subscribeToRequestMessages, validateChatMessage } from '../services/marketplace'
import type { AppUser, RentalMessage, RentalRequest } from '../types'

export function RequestChat({ request, user, onClose }: { request: RentalRequest; user: AppUser; onClose: () => void }) {
  const [messages, setMessages] = useState<RentalMessage[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const messageListRef = useRef<HTMLDivElement>(null)
  const readOnly = request.status === 'completed'
  const otherName = user.uid === request.ownerUid ? request.renterName : request.ownerName

  useEffect(() => {
    const unsubscribe = subscribeToRequestMessages(request, user, setMessages, caught => {
      setError(caught.message || 'Could not load this conversation.')
    })
    return unsubscribe
  }, [request, user])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  useEffect(() => {
    const list = messageListRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    const validation = validateChatMessage(draft)
    if (validation) { setError(validation); return }
    setBusy(true)
    try {
      await sendRequestMessage(request, user, draft)
      setDraft('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not send your message.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="request-chat-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="request-chat" role="dialog" aria-modal="true" aria-labelledby="request-chat-title">
      <header className="request-chat-header">
        <div className="request-chat-avatar">{otherName.slice(0, 1).toUpperCase()}</div>
        <div className="request-chat-heading"><span className="eyebrow">RENTO REQUEST CHAT</span><h2 id="request-chat-title">{otherName}</h2><p>{request.listingTitle} · {request.startDate} to {request.endDate}</p></div>
        <button type="button" className="icon-button" aria-label="Close chat" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="request-chat-safety"><ShieldCheck size={17} /><span><b>Keep it on RENTO.</b> Phone numbers, emails, links, and social handles are blocked to protect your privacy.</span></div>
      <div className="request-chat-messages" ref={messageListRef} aria-live="polite">
        {!messages.length && !error && <div className="request-chat-empty"><LockKeyhole size={20} /><b>{readOnly ? 'No messages in this conversation' : 'Your chat is ready'}</b><span>{readOnly ? 'This request is complete.' : 'Coordinate the pickup and return here after the request is accepted.'}</span></div>}
        {messages.map(message => <div key={message.id} className={`request-chat-message ${message.senderUid === user.uid ? 'mine' : ''}`}><div className="request-chat-message-meta"><b>{message.senderUid === user.uid ? 'You' : message.senderName}</b><time dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div><p>{message.body}</p></div>)}
        {error && <p className="request-chat-error" role="alert">{error}</p>}
      </div>
      {readOnly ? <div className="request-chat-readonly"><LockKeyhole size={15} /> This request is complete. The conversation is read-only.</div> : <form className="request-chat-composer" onSubmit={event => void submit(event)}><label className="sr-only" htmlFor="request-chat-message">Message</label><textarea id="request-chat-message" value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000} rows={2} placeholder="Write a message about the pickup or item…" /><div className="request-chat-compose-footer"><span>{draft.length}/1,000 · Contact details are blocked</span><button type="submit" className="button button-primary button-small" disabled={busy || !draft.trim()}>{busy ? 'Sending…' : 'Send'} <Send size={14} /></button></div></form>}
    </section>
  </div>
}
