'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import { BUDGETS, TIMELINES, consentText } from '@/lib/lead-consent'

interface Props {
  franchiseId: string
  franchiseName: string
  /** The brand has a confirmed account, so an enquiry reaches it straight away */
  isMember: boolean
  /** Opens the form when the page address ends in #enquire */
  openFromLink?: boolean
}

const EMPTY = { name: '', email: '', phone: '', city: '', investmentBudget: '', timeline: '', message: '' }
const field = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100 bg-white'
const label = 'block text-xs font-semibold text-gray-700 mb-1'

export default function ClientLeadSection({ franchiseId, franchiseName, isMember, openFromLink }: Props) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle')
  const [error, setError] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [consent, setConsent] = useState(false)
  const [trap, setTrap] = useState('')
  const [member, setMember] = useState(isMember)
  const [repeat, setRepeat] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (openFromLink && window.location.hash === '#enquire') setOpen(true)
  }, [openFromLink])

  // Signed-in buyers don't have to type their details again
  useEffect(() => {
    if (!open) return
    fetch('/api/buyer/me').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d?.buyer) return
      const b = d.buyer
      setForm((f) => ({
        ...f,
        name: f.name || b.name || '',
        email: f.email || b.email || '',
        phone: f.phone || b.phone || '',
        city: f.city || b.city || '',
        investmentBudget: f.investmentBudget || b.investmentBudget || '',
      }))
    }).catch(() => {})
  }, [open])

  // Escape closes, Tab stays inside, and the page behind doesn't scroll
  useEffect(() => {
    if (!open) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.current?.querySelector<HTMLElement>('input[name="name"]')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key !== 'Tab' || !dialog.current) return
      const items = Array.from(dialog.current.querySelectorAll<HTMLElement>('button, input:not([tabindex="-1"]), select, textarea, a[href]')).filter((el) => !el.hasAttribute('disabled'))
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = before }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function close() {
    setOpen(false)
    setError('')
    setStatus((s) => {
      if (s === 'success') { setForm(EMPTY); setConsent(false); return 'idle' }
      return s
    })
    opener.current?.focus()
  }

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setStatus('loading')
    setError('')
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ franchiseId, ...form, consent, fo_check: trap }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'We couldn\'t send your enquiry. Please try again.')
      setMember(!!data.isMember)
      setRepeat(!!data.repeat)
      setStatus('success')
    } catch (err) {
      setError(err instanceof TypeError ? 'We couldn\'t reach the site. Check your connection and try again.' : (err as Error).message)
      setStatus('idle')
    }
  }

  const id = `lead-${franchiseId}`

  return (
    <>
      <button
        ref={opener}
        onClick={() => setOpen(true)}
        className="btn-red px-6 py-2.5 rounded-xl font-semibold text-sm text-center w-full"
      >
        Ask about this franchise
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
          <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto text-left">
            <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-gray-100">
              <div>
                <h3 id={`${id}-title`} className="font-bold text-gray-900 text-base">Ask about {franchiseName}</h3>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  {isMember
                    ? `${franchiseName} has an account here and is told about your enquiry straight away.`
                    : `${franchiseName} hasn't joined FranchiseOntario yet. We'll keep your enquiry safe, and the brand can only see it after it signs up.`}
                </p>
              </div>
              <button type="button" onClick={close} aria-label="Close" className="p-2 -m-1 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0">
                <X size={18} className="text-gray-500" />
              </button>
            </div>

            {status === 'success' ? (
              <div className="p-8 text-center" role="status">
                <CheckCircle className="mx-auto mb-3 text-green-600" size={36} />
                <h4 className="font-bold text-gray-900 mb-2">{repeat ? 'You already asked today' : 'We have your enquiry'}</h4>
                <p className="text-sm text-gray-600 mb-2 leading-relaxed">
                  {member
                    ? `${franchiseName} will contact you directly.`
                    : `${franchiseName} will see it if it joins FranchiseOntario. If you're in a hurry, contact the brand through its own website as well.`}
                </p>
                <p className="text-sm text-gray-600 mb-5">
                  See all your enquiries in <a href="/account" className="text-red-700 underline font-semibold">your account</a>.
                </p>
                <button type="button" onClick={close} className="btn-red px-6 py-2.5 rounded-xl font-semibold text-sm">Done</button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor={`${id}-name`} className={label}>Full name</label>
                    <input id={`${id}-name`} name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={set('name')} className={field} />
                  </div>
                  <div>
                    <label htmlFor={`${id}-email`} className={label}>Email</label>
                    <input id={`${id}-email`} name="email" type="email" autoComplete="email" required maxLength={200} value={form.email} onChange={set('email')} className={field} />
                  </div>
                  <div>
                    <label htmlFor={`${id}-phone`} className={label}>Phone (optional)</label>
                    <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" maxLength={40} value={form.phone} onChange={set('phone')} className={field} />
                  </div>
                  <div>
                    <label htmlFor={`${id}-city`} className={label}>City you&apos;re looking in</label>
                    <input id={`${id}-city`} name="city" autoComplete="address-level2" required maxLength={80} value={form.city} onChange={set('city')} className={field} />
                  </div>
                  <div>
                    <label htmlFor={`${id}-budget`} className={label}>Investment budget</label>
                    <select id={`${id}-budget`} name="investmentBudget" required value={form.investmentBudget} onChange={set('investmentBudget')} className={field}>
                      <option value="">Choose a range</option>
                      {BUDGETS.map((b) => <option key={b}>{b}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`${id}-timeline`} className={label}>When you&apos;d like to start</label>
                    <select id={`${id}-timeline`} name="timeline" value={form.timeline} onChange={set('timeline')} className={field}>
                      <option value="">Choose (optional)</option>
                      {TIMELINES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor={`${id}-message`} className={label}>Message (optional)</label>
                  <textarea id={`${id}-message`} name="message" rows={3} maxLength={2000} value={form.message} onChange={set('message')} className={`${field} resize-none`} />
                </div>

                {/* Hidden from people; bots tend to fill it in */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
                  <label>Leave this empty<input name="fo_check" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label>
                </div>

                <label className="flex items-start gap-3 text-sm text-gray-700 leading-relaxed cursor-pointer">
                  <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-4 h-4 accent-red-600 flex-shrink-0" />
                  <span>{consentText(franchiseName, isMember)}</span>
                </label>

                {error && (
                  <p role="alert" className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5" /> {error}
                  </p>
                )}

                <button type="submit" disabled={status === 'loading'} className="w-full btn-red py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                  {status === 'loading' ? <><Loader2 size={14} className="animate-spin" /> Sending…</> : 'Send enquiry'}
                </button>
                <p className="text-xs text-gray-500 text-center">
                  No other brand receives your details. <a href="/privacy" className="underline">Privacy policy</a>
                </p>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
