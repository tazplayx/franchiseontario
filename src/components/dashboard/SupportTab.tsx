'use client'

import { useState } from 'react'
import { Area, Field, Notice, send, Submit } from '@/components/ui/form'
import type { BrandSession } from '@/lib/brand-session'

export default function SupportTab({ session }: { session: BrandSession }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [reason, setReason] = useState('')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState<'message' | 'removal' | null>(null)
  const [result, setResult] = useState<{ at: 'message' | 'removal'; ok: boolean; text: string } | null>(null)

  async function run(at: 'message' | 'removal', url: string, body: unknown, done: string, clear: () => void) {
    setBusy(at); setResult(null)
    const r = await send(url, body)
    setBusy(null)
    setResult({ at, ok: r.ok, text: r.ok ? done : r.data.error ?? '' })
    if (r.ok) clear()
  }
  const note = (at: string) => result?.at === at && <Notice kind={result.ok ? 'ok' : 'error'}>{result.text}</Notice>

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black text-gray-900">Support</h2>
      <form
        onSubmit={(e) => { e.preventDefault(); void run('message', '/api/tickets', { name: session.name, email: session.email, category: 'Brand account', subject: `${session.franchiseName}: ${subject}`, message }, 'Sent. We\'ll reply by email.', () => { setSubject(''); setMessage('') }) }}
        className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <p className="text-sm text-gray-700">Send us a message and we&apos;ll reply to <strong className="break-all">{session.email}</strong>.</p>
        <Field label="What is it about?" required maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} />
        <Area label="Message" required rows={5} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} />
        {note('message')}
        <Submit busy={busy === 'message'}>Send</Submit>
      </form>

      <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="font-black text-gray-900">Take your page down</h3>
        {!asking ? (
          <button onClick={() => setAsking(true)} className="text-sm text-gray-700 underline">Ask us to remove {session.franchiseName} from the directory</button>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run('removal', '/api/removal-request', { reason }, 'We have your request and will reply by email.', () => setReason('')) }}>
            <Area label="Why would you like it removed?" required minLength={20} maxLength={3000} value={reason} onChange={(e) => setReason(e.target.value)} hint="Your page stays up until we've replied. A paid plan is cancelled separately, under Billing." />
            {note('removal')}
            <Submit busy={busy === 'removal'}>Send request</Submit>
          </form>
        )}
      </div>
    </div>
  )
}
